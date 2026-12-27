using System.Runtime.CompilerServices;

namespace Linked;

/// <summary>Queries are read and written recursively. A stack that runs out would end the process, so it is an exception here.</summary>
internal static class Depth
{
    public static void Check()
    {
        if (!RuntimeHelpers.TryEnsureSufficientExecutionStack())
        {
            throw new QueryException("The query is nested too deeply. For many values, use a list: names.Contains(p.Name).");
        }
    }
}
