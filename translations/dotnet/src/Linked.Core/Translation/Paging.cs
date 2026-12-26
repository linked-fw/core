namespace Linked;

/// <summary>What paging means, the same for a query and a sub-select.</summary>
internal static class Paging
{
    public static int Check(int number) =>
        number >= 0 ? number : throw new QueryException($"Skip and Take need a number that is not negative, not {number}.");

    /// <summary>Skipping within a page leaves less of it.</summary>
    public static (int? Offset, int? Limit) Skip(int? offset, int? limit, int count) => count > 0 && count >= limit
        ? throw new QueryException($"After Take({limit}), or One, Skip({count}) leaves nothing to read. Skip first: .Skip({count}).Take({limit}).")
        : ((offset ?? 0) + count, limit - count);

    public static (int? Offset, int? Limit) Take(int? offset, int? limit, int count) =>
        (offset, limit is { } most ? Math.Min(most, count) : count);
}
