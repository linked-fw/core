using System.Globalization;
using People.Ontologies;

namespace People.Shapes;

/// <summary>From one day to another, as the literal <c>"2026-01-01/2026-01-31"^^bill:Period</c>.</summary>
[Datatype(Billing.Period, Extension = typeof(PeriodQueries))]
public sealed record Period : TypedLiteral
{
    public Period(string value)
        : base(value)
    {
        var days = value.Split('/');
        From = DateOnly.ParseExact(days[0], "yyyy-MM-dd", CultureInfo.InvariantCulture);
        Until = DateOnly.ParseExact(days[1], "yyyy-MM-dd", CultureInfo.InvariantCulture);
    }

    public Period(DateOnly from, DateOnly until)
        : this(string.Create(CultureInfo.InvariantCulture, $"{from:yyyy-MM-dd}/{until:yyyy-MM-dd}"))
    {
    }

    public DateOnly From { get; }

    public DateOnly Until { get; }
}

/// <summary>What a store can do with periods, when it lists "period" in Supports.</summary>
[QueryExtension("period")]
public static class PeriodQueries
{
    [QueryFunction(Billing.overlaps)]
    public static bool Overlaps(this Period? period, Period? other) => throw QueryExtensions.OnlyInQueries();

    [QueryFunction(Billing.days)]
    public static int? Days(this Period? period) => throw QueryExtensions.OnlyInQueries();

    [QueryAggregate(Billing.whole)]
    public static Period? Whole(this IEnumerable<Period?> periods) => throw QueryExtensions.OnlyInQueries();
}
