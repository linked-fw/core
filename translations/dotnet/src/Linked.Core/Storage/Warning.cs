namespace Linked;

/// <summary>What a program should know, and what does not stop it.</summary>
internal static class Warning
{
    /// <summary>Hands a warning to <see cref="LinkedStorage.OnWarning"/>. One that throws does not end what is under way half-way.</summary>
    public static void Write(string message)
    {
        try
        {
            if (LinkedStorage.OnWarning is { } handler)
            {
                handler(message);
            }
            else
            {
                Console.Error.WriteLine("[Linked] " + message);
            }
        }
        catch (Exception)
        {
            // What a program makes of a warning is its own matter; the queries of a transaction are not.
        }
    }
}
