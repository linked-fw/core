using Linked.Tests.Contract;
using Linked.Tests.Fixtures;

namespace Linked.Tests;

/// <summary>What looks right in C# and would mean something else in a store: refused, with what to write instead.</summary>
public class PitfallTests
{
    private const string A = "https://example.org/a";

    static PitfallTests() => ContractTests.Prepare();

    internal enum Phase
    {
        InProgress,
        Done,
    }

    [Shape("https://example.org/Job", Package = Packages.Core)]
    internal sealed class Job : Shape
    {
        [Property("https://example.org/phase")]
        public Phase Phase { get; set; }

        [Property("https://example.org/open")]
        public bool? IsOpen { get; set; }

        [Property("https://example.org/names", List = true)]
        public IReadOnlyList<string> Names { get; set; } = [];

        [Property("https://example.org/anything")]
        public object? Anything { get; set; }
    }

    [Shape("https://example.org/Typed", Package = Packages.Core)]
    internal sealed class OwnType : Shape
    {
        [Property("https://example.org/type")]
        public string? Type { get; set; }
    }

#nullable disable
    [Shape("https://example.org/Oblivious", Package = Packages.Core)]
    internal sealed class Oblivious : Shape
    {
        [Property("https://example.org/name")]
        public string Name { get; set; }
    }

    [Shape("https://example.org/Explicit", Package = Packages.Core)]
    internal sealed class Explicit : Shape
    {
        [Property("https://example.org/name", Required = true)]
        public string Name { get; set; }

        [Property("https://example.org/names")]
        public IReadOnlyList<string> Names { get; set; }

        [Property("https://example.org/count")]
        public int Count { get; set; }
    }
#nullable restore

    [Fact]
    public void An_enum_and_a_boolean_have_another_text_in_a_store()
    {
        Refuses(() => Job.Select(j => new { X = j.Phase.ToString() }), "Expr.Str(j.Phase)");
        Refuses(() => Job.Select(j => new { X = $"is {j.Phase}" }), "Expr.Str(");
        Refuses(() => Job.Select(j => new { X = "is " + j.IsOpen }), "Expr.Str(j.IsOpen)");
        Refuses(() => Job.DeleteWhere(j => j.IsOpen.ToString() == "True"), "Expr.Str(j.IsOpen)");
        Assert.Contains("""["STR",{"@path":"phase"}]""", Job.Select(j => new { X = Expr.Str(j.Phase) }).ToJson(), StringComparison.Ordinal);
        Assert.Contains("""["CONCAT","is ",["STR",{"@path":"isOpen"}]]""", Job.Select(j => new { X = $"is {Expr.Str(j.IsOpen)}" }).ToJson(), StringComparison.Ordinal);

        // A value of the program is written as C# writes it.
        var done = Phase.Done;
        Assert.Contains("""["CONCAT",["STR",{"@path":"phase"}]," Done True"]""",
            Job.Select(j => new { X = Expr.Str(j.Phase) + (" " + done + " " + true) }).ToJson(), StringComparison.Ordinal);
    }

    [Fact]
    public void The_message_says_what_to_write()
    {
        Refuses(() => Person.Select(p => new { X = p.Friends.Count(f => f.Name == "x") }), "Where(f => …).Count()");
        Refuses(() => Person.Select(p => new { X = p.Name!.CompareTo("x") }), "with 0, on the right");
        Refuses(() => Person.Select().Where(p => 0 < p.Name!.CompareTo("x")), "with 0, on the right");
        Refuses(() => Person.Select().Where(p => string.Compare(p.Name, "x", StringComparison.OrdinalIgnoreCase) > 0), "ToLower()");
        Refuses(() => Person.Select().Where(p => p.BestFriend == (Person)Node.Ref(A)), "Node.Ref<Person>(id)");
        Assert.Contains("another name", Assert.Throws<ShapeException>(() => Shapes.Get<OwnType>()).Message, StringComparison.Ordinal);
    }

    [Fact]
    public void Without_nullable_reference_types_a_shape_must_say_what_is_required()
    {
        Assert.Contains("<Nullable>enable</Nullable>", Assert.Throws<ShapeException>(() => Shapes.Get<Oblivious>()).Message, StringComparison.Ordinal);
        Assert.Equal([1, null, 1], Shapes.Get<Explicit>().Properties.Select(p => p.MinCount));
    }

    [Fact]
    public void Data_that_is_no_text_is_refused_where_the_class_says_string()
    {
        foreach (var data in new NodeData[]
        {
            new(typeof(Person)) { { "name", 5 } }, new(typeof(Person)) { { "hobby", true } }, new(typeof(Person)) { { "nickNames", new object[] { "a", 1 } } },
            new(typeof(Person)) { { "name", DateTime.UnixEpoch } }, new(typeof(Job)) { { "phase", "done" }, { "names", new object[] { "a", 1 } } },
        })
        {
            Assert.Contains("holds text, but was given", Assert.Throws<ShapeValidationException>(() => Shapes.Open(Shapes.Get(data.Shape!).Id).Create(data).ToJson()).Message, StringComparison.Ordinal);
        }

        Shapes.Open(Shapes.Get<Job>().Id).Create(new NodeData { { "phase", "done" }, { "anything", 5 } }).ToJson();
    }

    [Fact]
    public async Task What_was_read_is_a_node()
    {
        const string b = "https://example.org/b";
        var dataset = new AnsweringDataset($$$"""[{"id":"{{{A}}}","name":"Moa","bestFriend":{"id":"{{{b}}}"}}]""");
        var row = Assert.Single(await Person.Select(["name", "bestFriend"]).ExecAsync(dataset));
        var one = Assert.Single(await Person.Select(p => new { Person = p, p.Name, p.BestFriend }).ExecAsync(dataset));
        var whole = Assert.Single(await Person.SelectAll().ExecAsync(new AnsweringDataset($$"""[{"id":"{{A}}","name":"Moa","bestFriend":{"id":"{{b}}"},"extra":1}]""")));
        foreach (var query in new Func<NodeId, LinkedQuery>[] { id => Person.Select().For(id), id => Person.Delete(id), id => Person.Exists(id), id => Person.Update(p => new Person { Name = "x" }).For(id) })
        {
            Assert.Equal(query(A).ToJson(), query(row).ToJson());
            Assert.Equal(query(A).ToJson(), query(one.Person).ToJson());
            Assert.Equal(query(A).ToJson(), query(whole).ToJson());
        }

        var expected = Person.Update(p => new Person { BestFriend = Node.Ref<Person>(A) }).For(b).ToJson();
        Assert.Equal(expected, Person.Update(p => new Person { BestFriend = whole }).For(one.BestFriend!).ToJson());
        Assert.Equal(expected, Shapes.Open(Shapes.Get<Person>().Id).Update(new NodeData { { "bestFriend", row } }).For(b).ToJson());

        // The node itself is loaded; the one it leads to is known by its id only.
        Assert.False(Node.IsReference(whole));
        Assert.True(Node.IsReference(whole.BestFriend!));
        Assert.False(Node.IsReference(new Person()));
    }

    [Fact]
    public void A_relation_takes_no_node_of_another_shape()
    {
        CreateQuery<Row> With(object node) => Shapes.Open(Shapes.Get<Person>().Id).Create(new NodeData { { "name", "Moa" }, { "bestFriend", node } });
        Assert.Contains("must be a Person, not a Metric", Assert.Throws<ShapeValidationException>(() => With(Node.Ref<Metric>(A)).ToJson()).Message, StringComparison.Ordinal);
        foreach (var node in new object[] { Node.Ref(A), Node.Ref<Person>(A), Node.Ref<Employee>(A), Node.Ref<Shape>(A) })
        {
            With(node).ToJson();
        }
    }

    [Fact]
    public void The_id_of_a_context_is_the_context()
    {
        var me = QueryContext.Get<Person>("me");
        Assert.Equal(Person.Select().Where(p => p == me).ToJson(), Person.Select().Where(p => p.Id == me.Id).ToJson());
        Assert.Equal(Person.Select().Where(p => p != me).ToJson(), Person.Select().Where(p => me.Id != p.Id).ToJson());
        Assert.Equal(Person.DeleteWhere(p => p.BestFriend == me).ToJson(), Person.DeleteWhere(p => p.BestFriend!.Id == me.Id).ToJson());
        Assert.Contains("\"me\"", Assert.Throws<QueryException>(() => me.Id).Message, StringComparison.Ordinal);

        // Without this, a missing id would mean every node.
        string? id = null;
        Refuses(() => Person.DeleteWhere(p => p.Id != id), "is missing");
        Refuses(() => Person.Select().Where(p => p.Id == new Person().Id), "is missing");
    }

    [Fact]
    public void A_pattern_that_comes_as_data_has_a_limit()
    {
        static ShapeCatalog With(string pattern) => ShapeCatalog.FromJson($$"""
            [{"id":"urn:s","label":"S","propertyShapes":[{"id":"urn:s.a","label":"a","path":{"id":"urn:a"},"maxCount":1,"pattern":"{{pattern}}"}]}]
            """);
        Assert.Contains("at most 10000", Assert.Throws<ShapeException>(() => With(new string('(', 5001) + new string(')', 5001))).Message, StringComparison.Ordinal);
        With(new string('(', 4000) + new string(')', 4000));
        var slow = With("^(a+)+$").Open("urn:s").Create(new NodeData { { "a", new string('a', 40) + "b" } });
        Assert.Contains("too long", Assert.Throws<ShapeException>(() => slow.ToJson()).Message, StringComparison.Ordinal);
    }

    private static void Refuses(Func<LinkedQuery> query, string reason) =>
        Assert.Contains(reason, Assert.Throws<QueryException>(() => query().ToJson()).Message, StringComparison.Ordinal);
}
