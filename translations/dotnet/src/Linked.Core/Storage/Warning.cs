using System.Diagnostics;

namespace Linked;

/// <summary>What a program should know, and what does not stop it.</summary>
internal static class Warning
{
    /// <summary>Writes a warning to the listeners of <see cref="Trace"/>. One that throws does not end what is under way half-way.</summary>
    public static void Write(string message)
    {
        try
        {
            Trace.TraceWarning(message);
        }
        catch (Exception)
        {
            // What a program makes of a warning is its own matter; the queries of a transaction are not.
        }
    }
}
