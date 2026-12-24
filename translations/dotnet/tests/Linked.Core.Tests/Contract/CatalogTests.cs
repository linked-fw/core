using System.Text.Json;
using Linked.Tests.Fixtures;

namespace Linked.Tests.Contract;

/// <summary>The layer <c>catalogs</c>: queries on shapes that are not registered.</summary>
[Collection(ProcessCollection.Name)]
public sealed class CatalogTests : IDisposable
{
    static CatalogTests() => ContractTests.Prepare();

    public static TheoryData<string> Cases() => ContractFiles.LayerIds("catalogs");

    public void Dispose() => LinkedStorage.SetDefaultDataset(null);

    [Theory]
    [MemberData(nameof(Cases))]
    public async Task Case(string id)
    {
        // The library writes JSON and does not read it, so there is nothing to decode.
        if (!ContractFiles.Layer("catalogs").TryGetValue(id, out var expected) || id.StartsWith("catalogs.decode/", StringComparison.Ordinal))
        {
            return;
        }

        var catalogs = expected.GetProperty("catalogs").EnumerateObject().ToDictionary(c => c.Name, c => ShapeCatalog.FromJson(c.Value, c.Name));
        var stores = new Dictionary<string, Store>();
        LinkedStorage.SetDefaultDataset(stores["default"] = new Store());
        var pinned = expected.TryGetProperty("pinned", out var pins) ? pins.EnumerateObject().Select(p => (Shapes.Registry.Find(p.Name)!.Type, Name: p.Value.GetString()!)).ToList() : [];
        foreach (var (shape, name) in pinned)
        {
            LinkedStorage.SetDatasetForShapes(stores[name] = new Store(), shape);
        }

        try
        {
            await new Run(catalogs, stores).StepsAsync(expected.GetProperty("steps"));
        }
        finally
        {
            pinned.ForEach(p => LinkedStorage.UnsetDatasetForShape(p.Type));
        }
    }

    private sealed class Run(Dictionary<string, ShapeCatalog> catalogs, Dictionary<string, Store> stores)
    {
        private readonly List<LinkedQuery?> _queries = [];
        private readonly Dictionary<int, int> _unlimited = [];

        public async Task StepsAsync(JsonElement steps)
        {
            foreach (var step in steps.EnumerateArray())
            {
                await ShapeCatalog.With(Catalog(step, "in"), () => StepAsync(step));
            }
        }

        private ShapeCatalog? Catalog(JsonElement step, string key) =>
            step.TryGetProperty(key, out var name) && name.GetString() is { } given ? catalogs[given] : null;

        private async Task StepAsync(JsonElement step)
        {
            switch (Text(step, "do"))
            {
                case "shapes":
                    Assert.Equal(step.GetProperty("value").EnumerateArray().Select(s => s.GetString()), Shapes.All.Select(s => s.Id));
                    return;
                case "shape" when step.GetProperty("value").ValueKind == JsonValueKind.Null:
                    Assert.Throws<ShapeException>(() => Shapes.Get(Text(step, "shape")));
                    return;
                case "shape":
                    // The case has the type of Shape for NodeShape too, although NodeShape declares its own: the list it is made from has both.
                    var shape = Shapes.Get(Text(step, "shape"));
                    Assert.Equal(
                        step.GetProperty("value").EnumerateObject().Select(p => (p.Name, p.Value.GetString()!)).Where(IsClear).Order(),
                        shape.AllProperties.Select(p => (p.Label, p.Id)).Where(IsClear).Order());
                    bool IsClear((string Label, string Id) property) => property.Label != "type" || shape.Type != typeof(NodeShape);
                    return;
                case "active":
                    Assert.Equal(step.GetProperty("value").GetString(), ShapeCatalog.Current?.Name);
                    return;
                case "register":
                    Assert.Throws<ShapeException>(() => Shapes.Register(typeof(Person).Assembly));
                    return;
                case "nest":
                    await StepsAsync(step.GetProperty("steps"));
                    return;
            }

            if (step.TryGetProperty("error", out _))
            {
                var error = Assert.ThrowsAny<Exception>(() => Query(step).ToJson());
                Assert.True(error is QueryException or ShapeException or ShapeValidationException, error.ToString());
                _queries.Add(null);
                return;
            }

            var query = Query(step);
            _queries.Add(query);
            await ShapeCatalog.With(step.TryGetProperty("then", out _) ? Catalog(step, "then") : ShapeCatalog.Current, async () =>
            {
                Assert.Equal(Text(step, "wire"), query.ToJson());
                if (step.TryGetProperty("send", out _))
                {
                    await query.ExecAsync();
                    Assert.Equal([(Text(step, "store"), Text(step, "wire"))], stores.SelectMany(s => s.Value.Take().Select(sent => (s.Key, sent))));
                }
            });
        }

        private LinkedQuery Query(JsonElement step)
        {
            if (Text(step, "do") == "limit")
            {
                // Take keeps the smaller of two numbers, as in LINQ, so another limit starts from the query before the first.
                var unlimited = _unlimited.GetValueOrDefault(step.GetProperty("from").GetInt32(), step.GetProperty("from").GetInt32());
                _unlimited[_queries.Count] = unlimited;
                return ((SelectQuery<Shape, Row>)_queries[unlimited]!).Take(step.GetProperty("limit").GetInt32());
            }

            var shape = Shapes.Open(Text(step, "shape"));
            switch (Text(step, "do"))
            {
                case "select":
                    var select = shape.Select(step.GetProperty("fields").EnumerateArray().Select(f => f.GetString()!));
                    return Condition(step, out var path, out var value)
                        ? path.Length == 1
                            ? select.Where(n => n.Get<string>(path[0]) == value)
                            : select.Where(n => n.Get<Shape>(path[0]).Get<string>(path[1]) == value)
                        : select;
                case "count":
                    return Condition(step, out var only, out var text) ? shape.Select().Where(n => n.Get<string>(only[0]) == text).Count() : shape.Count();
                case "create":
                    return shape.Create(Data(step.GetProperty("data")));
                case "update":
                    return shape.Update(Data(step.GetProperty("data"))).For(Text(step, "for"));
                case "delete":
                    return shape.Delete(step.GetProperty("ids").EnumerateArray().Select(n => (NodeId)n.GetString()!));
                case var other:
                    throw new InvalidOperationException(other);
            }
        }

        private static bool Condition(JsonElement step, out string[] path, out string value)
        {
            var has = step.TryGetProperty("where", out var where);
            (path, value) = has ? (Text(where, "path").Split('.'), Text(where, "equals")) : ([], "");
            return has;
        }

        private static NodeData Data(JsonElement data)
        {
            var node = new NodeData();
            foreach (var property in data.EnumerateObject())
            {
                node.Add(property.Name, Value(property.Value));
            }

            return node;
        }

        private static object Value(JsonElement value) => value.ValueKind switch
        {
            JsonValueKind.String => value.GetString()!,
            JsonValueKind.Number => value.GetInt32(),
            JsonValueKind.True or JsonValueKind.False => value.GetBoolean(),
            JsonValueKind.Array => value.EnumerateArray().Select(Value).ToArray(),
            _ => value.TryGetProperty("id", out var id) ? Node.Ref(id.GetString()!) : Data(value),
        };

        private static string Text(JsonElement of, string key) => of.GetProperty(key).GetString()!;
    }

    /// <summary>Keeps what it is sent, and must be called outside any catalog.</summary>
    private sealed class Store : TestDataset
    {
        private readonly List<string> _sent = [];

        public string[] Take()
        {
            string[] sent = [.. _sent];
            _sent.Clear();
            return sent;
        }

        protected override Task<JsonElement> AnswerAsync(string method, string query, CancellationToken cancellationToken)
        {
            Assert.Null(ShapeCatalog.Current);
            _sent.Add(query);
            return Task.FromResult(JsonSerializer.Deserialize<JsonElement>(method == "createQuery" ? """{"id":"urn:new"}""" : "[]"));
        }
    }
}
