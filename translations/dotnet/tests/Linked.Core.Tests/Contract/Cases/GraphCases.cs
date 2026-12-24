using Linked.Tests.Fixtures;
using static Linked.Tests.Fixtures.Nodes;

namespace Linked.Tests.Contract.Cases;

[Corpus]
internal static class GraphCases
{
    private static GraphContent TextFirst => GraphContent.Turtle("<urn:a> <urn:b> 1 .") with { TextFirst = true };

    public static readonly Feature TriplesCases = new("triples")
    {
        ["node"] = () => Triples.ForNode(Entity("p1")),
        ["to-node"] = () => Triples.ToNode(Entity("p1")),
        ["predicate"] = () => Triples.WithPredicate(Field("tag")).From("urn:graph:a"),
        ["node-predicate"] = () => Triples.ForNode(Entity("p1")).WithPredicate(Field("tag")),
        ["to-node-predicate"] = () => Triples.ToNode(Entity("p1")).WithPredicate(Field("tag")),
        ["graphs"] = () => Triples.ForNode(Entity("p1")).From("urn:graph:b", "urn:graph:a", "urn:graph:b"),
        ["everything"] = () => Triples.ForNode(Entity("p1")).Take(10).From("urn:graph:a").WithPredicate(Field("tag")),
        ["graph"] = () => Graph.ReadContent<DraftGraph>("urn:graph:draft"),
        ["graph-limit"] = () => Graph.ReadContent<NamedGraph>("urn:graph:draft").Take(1001),
        ["exec"] = () => Sent(Triples.ForNode(Entity("p1"))),
        ["exists"] = () => Triples.ForNode(Entity("p1")).Take(10).Exists(),
        ["relative"] = () => Triples.ForNode(Node.Ref("p1")),
        ["limit-zero"] = () => Triples.ForNode(Entity("p1")).Take(0),
        ["predicate-alone"] = () => Triples.WithPredicate(Field("tag")),
        ["graph-from"] = () => Graph.ReadContent<DraftGraph>("urn:graph:draft").From("urn:graph:a"),
        ["empty-graphs"] = () => Triples.ForNode(Entity("p1")).From(),
    };

    public static readonly Feature TriplesTermsCases = new("triples.terms")
    {
        ["objects"] = () => Triples.ToNodes(Field("A"), Field("B")).From("urn:graph:a"),
        ["objects-predicate"] = () => Triples.ToNodes(Field("A"), Field("B")).WithPredicate(Field("topic")).From("urn:graph:a"),
        ["predicates"] = () => Triples.WithPredicates(Field("a"), Field("b")).From("urn:graph:a"),
        ["predicates-node"] = () => Triples.ForNode(Entity("p1")).WithPredicates(Field("a"), Field("b")),
        ["limit-dropped"] = () => Triples.ToNodes(Field("A")).From("urn:graph:a"),
        ["repeats"] = () => Triples.ToNodes(Field("A"), Field("A")).From("urn:graph:a"),
        ["which-exist"] = () => Triples.ToNodes(Field("A")).From("urn:graph:a"),
        ["objects-alone"] = () => Triples.ToNodes(Field("A"), Field("B")),
        ["objects-predicate-alone"] = () => Triples.ToNodes(Field("A")).WithPredicate(Field("topic")),
        ["objects-none"] = () => Triples.ToNodes().From("urn:graph:a"),
        ["predicates-none"] = () => Triples.WithPredicates().From("urn:graph:a"),
        ["predicates-to-node"] = () => Triples.ToNode(Entity("p1")).WithPredicates(Field("a"), Field("b")),
        ["predicates-alone"] = () => Triples.WithPredicates(Field("a")),
        ["exists"] = () => Sent(Triples.ToNodes(Field("A")).From("urn:graph:a")),
    };

    public static readonly Feature GraphQueriesCases = new("graph-queries")
    {
        ["create"] = () => Graph.Create(() => new OntologyGraph { Id = "urn:graph:o", Package = "@example/x", Version = "1.0.0" }),
        ["create-bare"] = () => Graph.Create(() => new NamedGraph { Id = "urn:graph:a" }),
        ["create-all-fields"] = () => Graph.Create(() => new OntologyGraph
        {
            Id = "urn:graph:o",
            Package = "@example/x",
            Sources = new[] { "https://example.org/a.ttl" },
            AttributedTo = Entity("p1"),
            FeedsHierarchy = true,
            PackageHashes = new[] { "h1", "h2" },
        }),
        ["create-content"] = () => Graph.Create(() => new DraftGraph { Id = "urn:graph:d" })
            .WithContent(GraphContent.Turtle("<urn:a> <urn:b> \"c\" .")),
        ["create-content-hash"] = () => Graph.Create(() => new ShapesGraph { Id = "urn:graph:s", Package = "@example/x" })
            .WithContent(GraphContent.NTriples("<urn:a> <urn:b> \"c\" .\n"), contentHash: "abc"),
        ["update"] = () => Graph.Update<OntologyGraph>("urn:graph:o", _ => new OntologyGraph { Version = "1.1.0" }),
        ["update-replace"] = () => Graph.Update<OntologyGraph>("urn:graph:o", _ => new OntologyGraph { Version = "1.1.0" })
            .ReplaceContent(GraphContent.Turtle("")),
        ["update-patch"] = () => Graph.Update<OntologyGraph>("urn:graph:o", _ => new OntologyGraph { Version = "1.1.0" })
            .Insert(GraphContent.Turtle("<urn:a> <urn:b> 1 .")).Delete(GraphContent.Turtle("<urn:a> <urn:b> 2 .")).WithContentHash("h"),
        ["update-unset"] = () => Graph.Update<ComponentsGraph>("urn:graph:c", _ => new ComponentsGraph { AttributedTo = null }),
        ["replace"] = () => Graph.ReplaceContent<DraftGraph>("urn:graph:d", GraphContent.Turtle("<urn:a> <urn:b> 1 .")),
        ["replace-text-first"] = () => Graph.ReplaceContent<DraftGraph>("urn:graph:d", TextFirst),
        ["replace-text-first-sent"] = () => Sent(Graph.ReplaceContent<DraftGraph>("urn:graph:d", TextFirst)),
        ["patch-text-first"] = () => Graph.PatchContent<DraftGraph>("urn:graph:d").Insert(TextFirst),
        ["replace-hash"] = () => Graph.ReplaceContent<DraftGraph>("urn:graph:d", GraphContent.Turtle("<urn:a> <urn:b> 1 ."), contentHash: "h"),
        ["patch"] = () => Graph.PatchContent<DraftGraph>("urn:graph:d").Insert(GraphContent.Turtle("<urn:a> <urn:b> 1 .")),
        ["drop"] = () => Graph.Drop<DraftGraph>("urn:graph:d"),
        ["own-name"] = () => Graph.Create(() => new OntologyGraph
        {
            Id = OntologyGraph.IriFor("@example/Field_Notes"),
            Package = "@example/Field_Notes",
        }),
        ["shapes-name"] = () => Graph.Drop<ShapesGraph>(ShapesGraph.IriFor("acme.inventory")),
        ["records"] = () => NamedGraph.Select(g => new object?[] { g.Name, g.ContentHash, g.Modified }),
        ["exec"] = () => Sent(Graph.Drop<DraftGraph>("urn:graph:d")),
        ["relative"] = () => Graph.Drop<DraftGraph>("d"),
        ["portable"] = () => Graph.Drop<DraftGraph>(Graphs.Default),
        ["registry"] = () => Graph.Update<NamedGraph>(Graphs.Registry, _ => new NamedGraph { }),
        ["upsert"] = () => DraftGraph.Upsert(_ => new DraftGraph { }).For("urn:graph:d"),
        ["delete-all"] = () => DraftGraph.DeleteAll(),
        ["delete-where"] = () => DraftGraph.DeleteWhere(g => g.Name != null),
        ["patch-both"] = () => Graph.PatchContent<DraftGraph>("urn:graph:d").Insert(GraphContent.Turtle("<urn:a> <urn:b> 1 .")).Delete(GraphContent.Turtle("<urn:a> <urn:b> 2 .")),
        ["patch-delete"] = () => Graph.PatchContent<DraftGraph>("urn:graph:d").Delete(GraphContent.Turtle("<urn:a> <urn:b> 2 .")),
        ["patch-delete-first"] = () => Graph.PatchContent<DraftGraph>("urn:graph:d").Delete(GraphContent.Turtle("<urn:a> <urn:b> 2 .")).Insert(GraphContent.Turtle("<urn:a> <urn:b> 1 .")),
        ["patch-delete-first-sent"] = () => Sent(Graph.PatchContent<DraftGraph>("urn:graph:d").Delete(GraphContent.Turtle("<urn:a> <urn:b> 2 .")).Insert(GraphContent.Turtle("<urn:a> <urn:b> 1 ."))),
    };
}
