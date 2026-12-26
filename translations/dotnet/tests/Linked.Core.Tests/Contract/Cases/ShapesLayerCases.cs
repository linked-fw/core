using Linked.Tests.Fixtures;

namespace Linked.Tests.Contract.Cases;

/// <summary>The cases of the shapes layer. Shapes and properties are answered by their IRIs.</summary>
internal static class ShapesLayerCases
{
    private const string FieldPackage = Packages.FieldNotes;
    private const string FieldShapes = "https://linked.cm/shape/field-notes/";
    private const string T = "https://example.org/T";

    private static readonly TurtleOptions WithField = new() { Prefixes = Named(("field", Ns.Field)) };

    private static readonly ShapesFeature Inheritance = new("registry.inheritance")
    {
        ["super"] = _ => Iris(Shapes.Get<PressReleaseShape>().SuperShapes),
        ["super-one"] = _ => Iris(Shapes.Get<Topic>().SuperShapes),
        ["super-root"] = _ => Iris(Shapes.Get<Shape>().SuperShapes),
        ["sub"] = shapes => Iris(shapes.SubShapesOf(Shapes.Get<Entry>())),
        ["sub-direct"] = shapes => new[] { Iris(shapes.SubShapesOf(Shapes.Get<Person>())), Iris(shapes.SubShapesOf(Shapes.Get<Pet>())) },
        ["sub-none"] = shapes => Iris(shapes.SubShapesOf(Shapes.Get<Dog>())),
        ["sub-root"] = shapes => Iris(shapes.SubShapesOf(Shapes.Get<Shape>())),
        ["is-sub"] = _ => new[]
        {
            Shapes.Get<PressReleaseShape>().IsSubShapeOf(Shapes.Get<Entry>()),
            Shapes.Get<PressReleaseShape>().IsSubShapeOf(Shapes.Get<Article>()),
            Shapes.Get<Topic>().IsSubShapeOf(Shapes.Get<Shape>()),
        },
        ["is-not-sub"] = _ => new[]
        {
            Shapes.Get<Entry>().IsSubShapeOf(Shapes.Get<Entry>()),
            Shapes.Get<Entry>().IsSubShapeOf(Shapes.Get<Article>()),
            Shapes.Get<Topic>().IsSubShapeOf(Shapes.Get<SubTopic>()),
        },
    };

    private static readonly ShapesFeature Lookup = new("registry.lookup")
    {
        ["all"] = shapes => Iris(shapes.All),
        ["all-classes"] = shapes => shapes.All.Select(s => s.Type).Select(type => Shapes.Get(type).Id),
        ["by-iri"] = shapes => shapes.Find(FieldShapes + "Topic")?.Id,
        ["class-by-iri"] = shapes => Shapes.Get(shapes.Find(FieldShapes + "PressRelease")!.Type).Id,
        ["by-reference"] = shapes => shapes.Find(Node.Ref("https://acme.example.org/shape/acme-inventory/Part").Id!)?.Id,
        ["unknown"] = shapes => shapes.Find(FieldShapes + "Nothing")?.Id,
    };

    private static readonly ShapesFeature PackageCases = new("registry.packages")
    {
        ["names"] = shapes => shapes.Packages,
        ["shapes"] = shapes => Iris(shapes.InPackage(FieldPackage)),
        ["base-uri"] = shapes => Iris(shapes.InPackage(Packages.Inventory)),
        ["core"] = shapes => Iris(shapes.InPackage(Packages.Core)),
        ["unknown"] = shapes => Iris(shapes.InPackage("nothing")),
        ["sub-shape"] = shapes => shapes.InPackage(FieldPackage).Contains(Shapes.Get<Section>()),
    };

    private static readonly ShapesFeature Properties = new("registry.properties")
    {
        ["own"] = _ => Ids(Shapes.Get<PressReleaseShape>().Properties),
        ["all"] = _ => Ids(Shapes.Get<PressReleaseShape>().SuperShapes.Prepend(Shapes.Get<PressReleaseShape>()).SelectMany(s => s.Properties)),
        ["unique"] = _ => Ids(Shapes.Get<PressReleaseShape>().AllProperties),
        ["unique-employee"] = _ => Ids(Shapes.Get<Employee>().AllProperties),
        ["root"] = _ => Ids(Shapes.Get<Shape>().Properties),
        ["by-label"] = _ => new[] { "title", "code", "label", "nothing" }.Select(label => Shapes.Get<Article>().Find(label)?.Id),
        ["by-label-own"] = _ => new[] { "title", "code" }.Select(label => Shapes.Get<Article>().Properties.FirstOrDefault(p => p.Label == label)?.Id),
        ["metamodel"] = _ => new[] { Ids(Shapes.Get<NodeShape>().Properties), Ids(Shapes.Get<PropertyShape>().Properties) },
    };

    private static readonly ShapesFeature TargetClasses = new("registry.target-class")
    {
        ["own"] = _ => Shapes.Get<Article>().TargetClass,
        ["inherited"] = _ => Shapes.Get<SubTopic>().TargetClass,
        ["none"] = _ => new[] { Shapes.Get<Crate>().TargetClass, Shapes.Get<Shape>().TargetClass },
        ["one"] = shapes => Iris(shapes.ForClass(Ns.Field + "Article")),
        ["several"] = shapes => Iris(shapes.ForClass(Ns.Field + "Trail")),
        ["sub-shape-left-out"] = shapes => Iris(shapes.ForClass(Ns.Field + "Topic")),
        ["sub-shape-class"] = shapes => Iris(shapes.ForClass(Ns.Field + "PressRelease")),
        ["unknown"] = shapes => Iris(shapes.ForClass(Ns.Field + "Nothing")),
    };

    private static readonly ShapesFeature TurtleShapes = new("turtle.shapes")
    {
        ["Person"] = _ => Turtle<Person>(),
        ["Employee"] = _ => Turtle<Employee>(),
        ["Pet"] = _ => Turtle<Pet>(),
        ["Dog"] = _ => Turtle<Dog>(),
        ["Metric"] = _ => Turtle<Metric>(),
        ["Topic"] = _ => Turtle<Topic>(),
        ["Section"] = _ => Turtle<Section>(),
        ["Entry"] = _ => Turtle<Entry>(),
        ["Article"] = _ => Turtle<Article>(),
        ["PressRelease"] = _ => Turtle<PressReleaseShape>(),
        ["Part"] = _ => Turtle<Part>(),
        ["SubTopic"] = _ => Turtle<SubTopic>(),
        ["IndexCard"] = _ => Turtle<IndexCard>(),
        ["Trail"] = _ => Turtle<Trail>(),
        ["Specimen"] = _ => Turtle<Specimen>(),
        ["Crate"] = _ => Turtle<Crate>(),
        ["Blank"] = _ => Turtle<Blank>(),
        ["Extended"] = _ => ShapeTurtle.Write([GivenAsData.Extended], WithField),
        ["Sparse"] = _ => ShapeTurtle.Write([GivenAsData.Sparse], WithField),
        ["Patterns"] = _ => Turtle<Patterns>(),
        ["Translated"] = _ => Turtle<Translated>(),
        ["Sealed"] = _ => Turtle<Sealed>(),
        ["Awake"] = _ => Turtle<Awake>(),
        ["Resealed"] = _ => Turtle<Resealed>(),
        ["Reopened"] = _ => Turtle<Reopened>(),
    };

    private static readonly ShapesFeature TurtleSettings = new("turtle.options")
    {
        ["no-prefixes"] = _ => ShapeTurtle.Write([Shapes.Get<Topic>()]),
        ["several"] = _ => ShapeTurtle.Write([Shapes.Get<Topic>(), Shapes.Get<Section>(), Shapes.Get<Part>()]),
        ["several-reversed"] = _ => ShapeTurtle.Write([Shapes.Get<Part>(), Shapes.Get<Section>(), Shapes.Get<Topic>()]),
        ["repeated"] = _ => ShapeTurtle.Write([Shapes.Get<Topic>(), Shapes.Get<Topic>()]),
        ["blank-nodes"] = _ => ShapeTurtle.Write([Shapes.Get<Trail>(), Shapes.Get<SubTopic>()]),
        ["none"] = _ => WriteNothing(new()),
        ["longest"] = _ => ShapeTurtle.Write(
            [Shapes.Get<Topic>()], new() { Prefixes = Named(("e", "https://example.org/"), ("field", Ns.Field), ("topic", Ns.Field + "Top")) }),
        ["same-namespace"] = _ => ShapeTurtle.Write([Shapes.Get<Topic>()], new() { Prefixes = Named(("z", Ns.Field), ("f", Ns.Field)) }),
        ["fixed-again"] = _ => WriteNothing(new() { Prefixes = Named(("sh", "http://www.w3.org/ns/shacl#")) }),
        ["own-namespace"] = _ => ShapeTurtle.Write([Shapes.Get<Section>()], new() { OwnNamespace = FieldShapes }),
        ["fixed-prefix"] = _ => WriteNothing(new() { Prefixes = Named(("sh", "https://example.org/")) }),
        ["prefix-name"] = _ => WriteNothing(new() { Prefixes = Named(("1st", "https://example.org/")) }),
        ["prefix-namespace"] = _ => WriteNothing(new() { Prefixes = Named(("e", "example")) }),
        ["own-namespace-relative"] = _ => WriteNothing(new() { OwnNamespace = "/shape/" }),
        ["no-id"] = _ => ShapeTurtle.Write([new NodeData { { "properties", Array.Empty<NodeData>() } }]),
        ["negated-path"] = _ => ShapeTurtle.Write([Shapes.Get<Route>()]),
        ["invalid-metadata"] = _ => ShapeTurtle.Write(
        [
            new NodeData("urn:s")
            {
                { "properties", new[] { new NodeData("urn:s.a") { { "path", Node.Ref("urn:p") }, { "label", "a" }, { "displayRank", 2.5 } } } },
            },
        ]),
        ["unsafe-iri"] = _ => ShapeTurtle.Write([new NodeData("https://example.org/a b") { { "properties", Array.Empty<NodeData>() } }]),
    };

    private static readonly ShapesFeature SingleOwners = new("turtle.single-owner")
    {
        ["one"] = _ => ShapeTurtle.WriteSingleOwners([Shapes.Get<Section>()], WithField),
        ["lists"] = _ => ShapeTurtle.WriteSingleOwners([Shapes.Get<Article>()], WithField),
        ["several"] = _ => ShapeTurtle.WriteSingleOwners([Shapes.Get<Article>(), Shapes.Get<Topic>(), Shapes.Get<Section>()]),
        ["nothing-owned"] = _ => ShapeTurtle.WriteSingleOwners([Shapes.Get<Topic>()]),
        ["no-target-class"] = _ => ShapeTurtle.WriteSingleOwners([Shapes.Get<Crate>()]),
        ["complex-path"] = _ => ShapeTurtle.WriteSingleOwners([Shapes.Get<Trail>()]),
    };

    private static readonly ShapesFeature TurtlePackages = new("turtle.packages")
    {
        ["core"] = shapes => ShapeTurtle.WritePackage(Packages.Core, registry: shapes),
        ["package"] = shapes => ShapeTurtle.WritePackage(FieldPackage, WithField, shapes),
        ["base-uri"] = shapes => ShapeTurtle.WritePackage(Packages.Inventory, registry: shapes),
        ["unknown"] = shapes => ShapeTurtle.WritePackage("nothing", registry: shapes),
        ["negated-path"] = shapes => ShapeTurtle.WritePackage(FieldPackage, registry: shapes),
    };

    private static readonly ShapesFeature HashValues = new("shape-hash.values")
    {
        ["empty"] = _ => new NodeData(T),
        ["strings"] = _ => new NodeData(T) { { "name", "a \"b\"\n\\ é ☕ 🎉 \u2028 \u0001" } },
        ["numbers"] = _ => new NodeData(T) { { "a", 0 }, { "b", -0.0 }, { "c", 1.5m }, { "d", 1e21 }, { "e", 1e-7 }, { "f", -3 }, { "g", 100L } },
        ["booleans"] = _ => new NodeData(T) { { "closed", true }, { "deactivated", false } },
        ["dates"] = _ => new NodeData(T) { { "defaultValue", new DateTimeOffset(2024, 2, 29, 10, 0, 0, TimeSpan.Zero) } },
        ["nothing"] = _ => new NodeData(T) { { "a", null }, { "c", new object?[] { null, null } } },
        ["keys"] = _ => new NodeData(T) { { "b", 1 }, { "a", 1 }, { "B", 1 }, { "_", 1 }, { "ab", 1 }, { "\uffee", 1 }, { "🎉", 1 } },
        ["sets"] = _ => new NodeData(T)
        {
            { "message", new[] { "b", "a", "b" } },
            { "targetSubjectsOf", new[] { Node.Ref("x:2"), Node.Ref("x:1") } },
            { "mixed", new object[] { 10, 9, "9", true } },
        },
        ["ordered"] = _ => new NodeData(T)
        {
            { "ignoredProperties", new[] { Node.Ref("x:2"), Node.Ref("x:1") } },
            { "properties", new[] { new NodeData("x:p") { { "in", new object[] { "b", "a", "b", 1 } } } } },
        },
        ["shapes"] = _ => new NodeData(T) { { "path", new NodeData(typeof(PathNode)) { { "inversePath", Node.Ref("x:p") } } } },
        ["cells"] = _ => new NodeData(T) { { "andShapes", Node.List([Node.Ref("x:2"), Node.Ref("x:1")], "x:s.and") } },
    };

    private static readonly ShapesFeature HashShapes = new("shape-hash.shapes")
    {
        ["Topic"] = _ => Shapes.Get<Topic>(),
        ["Section"] = _ => Shapes.Get<Section>(),
        ["Entry"] = _ => Shapes.Get<Entry>(),
        ["Article"] = _ => Shapes.Get<Article>(),
        ["PressRelease"] = _ => Shapes.Get<PressReleaseShape>(),
        ["Part"] = _ => Shapes.Get<Part>(),
        ["NativeTypes"] = _ => Shapes.Get<NativeTypes>(),
        ["SubTopic"] = _ => Shapes.Get<SubTopic>(),
        ["IndexCard"] = _ => Shapes.Get<IndexCard>(),
        ["Trail"] = _ => Shapes.Get<Trail>(),
        ["Specimen"] = _ => Shapes.Get<Specimen>(),
        ["Crate"] = _ => Shapes.Get<Crate>(),
        ["Blank"] = _ => Shapes.Get<Blank>(),
        ["Extended"] = _ => GivenAsData.Extended,
        ["Sparse"] = _ => GivenAsData.Sparse,
        ["Patterns"] = _ => Shapes.Get<Patterns>(),
        ["Translated"] = _ => Shapes.Get<Translated>(),
        ["Sealed"] = _ => Shapes.Get<Sealed>(),
        ["Awake"] = _ => Shapes.Get<Awake>(),
        ["Resealed"] = _ => Shapes.Get<Resealed>(),
        ["Reopened"] = _ => Shapes.Get<Reopened>(),
        ["core-Shape"] = _ => Shapes.Get<Shape>(),
        ["core-NodeShape"] = _ => Shapes.Get<NodeShape>(),
        ["core-PropertyShape"] = _ => Shapes.Get<PropertyShape>(),
        ["core-List"] = _ => Shapes.Get<List>(),
        ["core-PathNode"] = _ => Shapes.Get<PathNode>(),
        ["core-PathList"] = _ => Shapes.Get<PathList>(),
        ["core-PropertyGroup"] = _ => Shapes.Get<PropertyGroup>(),
        ["core-OntologySync"] = _ => Shapes.Get<OntologySync>(),
        ["core-NamedGraph"] = _ => Shapes.Get<NamedGraph>(),
        ["core-OntologyGraph"] = _ => Shapes.Get<OntologyGraph>(),
        ["core-ShapesGraph"] = _ => Shapes.Get<ShapesGraph>(),
        ["core-ComponentsGraph"] = _ => Shapes.Get<ComponentsGraph>(),
        ["core-DraftGraph"] = _ => Shapes.Get<DraftGraph>(),
    };

    private static readonly ShapesFeature SyncData = new("shape-sync.data")
    {
        ["Topic"] = _ => One<Topic>(force: true),
        ["Section"] = _ => One<Section>(force: true),
        ["Entry"] = _ => One<Entry>(force: true),
        ["Article"] = _ => One<Article>(force: true),
        ["PressRelease"] = _ => One<PressReleaseShape>(force: true),
        ["Part"] = _ => One<Part>(force: true),
        ["SubTopic"] = _ => One<SubTopic>(force: true),
        ["IndexCard"] = _ => One<IndexCard>(force: true),
        ["Trail"] = _ => One<Trail>(force: true),
        ["Specimen"] = _ => One<Specimen>(force: true),
        ["Crate"] = _ => One<Crate>(force: true),
    };

    private static readonly ShapesFeature SyncOneShape = new("shape-sync.one")
    {
        ["new"] = _ => One<Topic>(),
        ["by-iri"] = _ => new SyncOne((ds, options) => ds.SyncShapeAsync(FieldShapes + "Topic", options)),
        ["unchanged"] = _ => One<Topic>(),
        ["changed"] = _ => One<Topic>(),
        ["no-hash"] = _ => One<Topic>(),
        ["no-answer"] = _ => One<Topic>(),
        ["other-rows"] = _ => One<Topic>(),
        ["force"] = _ => One<Topic>(force: true),
    };

    private static readonly ShapesFeature SyncAllShapes = new("shape-sync.all")
    {
        ["empty-store"] = _ => new SyncAll(new()),
        ["unchanged"] = _ => new SyncAll(new()),
        ["one-changed"] = _ => new SyncAll(new()),
        ["order"] = _ => new SyncAll(new()),
        ["core-package"] = _ => new SyncAll(new()),
        ["orphan-left"] = _ => new SyncAll(new()),
        ["force"] = _ => new SyncAll(new() { Force = true }),
    };

    private static readonly ShapesFeature Orphans = new("shape-sync.orphans")
    {
        ["all"] = _ => new SyncAll(new() { Orphans = OrphanScope.All }),
        ["owned"] = _ => new SyncAll(new() { Orphans = OrphanScope.OwnedNamespaces }),
        ["owned-built-in-only"] = _ => new SyncAll(new() { Orphans = OrphanScope.OwnedNamespaces }),
        ["none"] = _ => new SyncAll(new() { Orphans = OrphanScope.None }),
        ["after-writes"] = _ => new SyncAll(new() { Orphans = OrphanScope.All }),
        ["force"] = _ => new SyncAll(new() { Orphans = OrphanScope.All, Force = true }),
    };

    private static readonly ShapesFeature Failures = new("shape-sync.failures")
    {
        ["unknown-iri"] = _ => new SyncOne((ds, options) => ds.SyncShapeAsync(FieldShapes + "Nothing", options)),
        ["core-package"] = _ => One<Person>(),
        ["built-in"] = _ => One<Shape>(),
        ["generated-iri"] = _ => One<Section>(),
        ["generated-iri-all"] = _ => new SyncAll(new()),
        ["negated-path"] = _ => One<Route>(),
        ["negated-path-all"] = _ => new SyncAll(new()),
        ["negated-path-force"] = _ => new SyncAll(new() { Force = true }),
        ["read-fails"] = _ => One<Topic>(),
        ["read-fails-all"] = _ => new SyncAll(new()),
        ["delete-fails"] = _ => One<Topic>(),
        ["create-fails"] = _ => One<Topic>(),
        ["one-task-fails"] = _ => new SyncAll(new()),
    };

    private static SyncOne One<TShape>(bool force = false)
        where TShape : Shape => new((ds, options) => ds.SyncShapeAsync<TShape>(options), force);

    private static string Turtle<TShape>()
        where TShape : Shape => ShapeTurtle.Write([Shapes.Get<TShape>()], WithField);

    private static string WriteNothing(TurtleOptions options) => ShapeTurtle.Write(Array.Empty<ShapeMetadata>(), options);

    private static IEnumerable<string> Iris(IEnumerable<ShapeMetadata> shapes) => shapes.Select(s => s.Id);

    private static IEnumerable<string> Ids(IEnumerable<PropertyMetadata> properties) => properties.Select(p => p.Id);

    private static Dictionary<string, string> Named(params (string Name, string Namespace)[] prefixes) =>
        prefixes.ToDictionary(p => p.Name, p => p.Namespace);
}
