namespace Linked;

/// <summary>What paging means, the same for a query and a sub-select.</summary>
internal static class Paging
{
    public static int Check(int number) =>
        number >= 0 ? number : throw new QueryException($"Skip and Take need a number that is not negative, not {number}.");

    /// <summary>Skipping within a page leaves less of it.</summary>
    public static (int? Offset, int? Limit) Skip(int? offset, int? limit, int count) =>
        ((offset ?? 0) + count, limit is { } most ? Math.Max(0, most - count) : null);

    public static (int? Offset, int? Limit) Take(int? offset, int? limit, int count) =>
        (offset, limit is { } most ? Math.Min(most, count) : count);
}
