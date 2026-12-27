using Linked.Tests.Fixtures;
using static Linked.Tests.Fixtures.Nodes;

namespace Linked.Tests.Contract.Cases;

[Corpus]
internal static class ExtensionCases
{
    private static readonly Span Given = new("1..5");

    public static readonly Feature ExtensionsCallsCases = new("extensions.calls")
    {
        ["field"] = () => Booking.Select(b => new { Long = b.During.Measure() }),
        ["chain"] = () => Booking.Select(b => new { Long = Math.Round(b.During.Widen(2).Measure()!.Value) }),
        ["condition"] = () => Booking.Select(b => b.Name).Where(b => b.During.Overlaps(Given)),
        ["comparison"] = () => Booking.Select(b => b.Name).Where(b => b.During.Measure() > 3),
        ["equals"] = () => Booking.Select(b => b.Name).Where(b => b.During == Given),
        ["path-argument"] = () => Booking.Select(b => b.Name).Where(b => b.During.Overlaps(b.During)),
        ["aggregate"] = () => Booking.Select(b => new { All = b.Breaks.Hull() }),
        ["set-method"] = () => Booking.Select(b => new { X = b.Breaks.Each().Measure() }),
        ["grouped"] = () => Booking.Select().GroupBy(b => b.Name).Select(g => new { Name = g.Key, All = g.Select(b => b.During).Hull(), N = g.Count() }),
        ["sort"] = () => Booking.Select(b => b.Name).OrderBy(b => b.During.Measure()),
        ["minus"] = () => Booking.Select(b => b.Name).Minus(b => b.During.Overlaps(Given)),
        ["match"] = () => Booking.Select(b => new { Others = Booking.Match(o => o.During.Overlaps(b.During)).Select(o => new[] { o.Name }) }),
        ["with-min"] = () => Booking.Select(b => new { First = Expr.Min(b.Name), Long = b.During.Measure() }),
        ["value-only"] = () => Booking.Select(b => new object?[] { b.Name, b.During }),
        ["count"] = () => Booking.Select(b => b.Name).Where(b => b.During.Overlaps(Given)).Count(),
        ["ask"] = () => Booking.Select(b => b.Name).Where(b => b.During.Overlaps(Given)).Exists(),
        ["create"] = () => Booking.Create(new Booking { Name = "Hall", During = Given, Breaks = [new Span("2..3")] }),
        ["update"] = () => Booking.Update(b => new Booking { During = b.During.Widen(1) }).For(Entity("b1")),
        ["update-where"] = () => Booking.Update(b => new Booking { Name = "Hall" }).Where(b => b.During.Measure() > 3),
        ["upsert"] = () => Booking.Upsert(b => new Booking { During = b.During.Widen(1) }).For(Entity("b1")),
        ["transaction"] = () => Booking.DeleteWhere(b => b.During.Measure() > 3).InTransaction("tx-1"),
        ["delete"] = () => Booking.DeleteWhere(b => b.During.Measure() > 3),
    };

    public static readonly Feature ExtensionsRegisterCases = new("extensions.register")
    {
        ["name"] = () => QueryExtensions.Register(typeof(BadName)),
        ["name-dash"] = () => QueryExtensions.Register(typeof(BadNameDash)),
        ["name-of-core"] = () => QueryExtensions.Register(typeof(NameOfCore)),
        ["member"] = () => QueryExtensions.Register(typeof(BadMember)),
        ["member-twice"] = () => QueryExtensions.Register(typeof(MemberTwice)),
        ["relative-iri"] = () => QueryExtensions.Register(typeof(RelativeIri)),
        ["datatype-taken"] = () =>
        {
            QueryExtensions.Register(typeof(SpanQueries));
            return QueryExtensions.Register(typeof(DatatypeTaken));
        },
    };

    [QueryExtension("Span2")]
    private static class BadName;

    [QueryExtension("time-span")]
    private static class BadNameDash;

    [QueryExtension("min")]
    private static class NameOfCore;

    [QueryExtension("other")]
    private static class BadMember
    {
        [QueryFunction(Ns.Field + "x", Name = "a.b")]
        public static int X(string text) => throw QueryExtensions.OnlyInQueries();
    }

    [QueryExtension("other")]
    private static class MemberTwice
    {
        [QueryFunction(Ns.Field + "x")]
        public static int X(string text) => throw QueryExtensions.OnlyInQueries();

        [QueryAggregate(Ns.Field + "y")]
        public static int X(IEnumerable<string> texts) => throw QueryExtensions.OnlyInQueries();
    }

    [QueryExtension("other")]
    private static class RelativeIri
    {
        [QueryFunction("x")]
        public static int X(string text) => throw QueryExtensions.OnlyInQueries();
    }

    [QueryExtension("other")]
    private static class DatatypeTaken;

    [Datatype(Ns.Field + "span", Extension = typeof(DatatypeTaken))]
    private sealed record OtherSpan(string Value) : TypedLiteral(Value);
}
