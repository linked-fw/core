namespace Linked;

/// <summary>A call to a data server that failed.</summary>
public class RemoteDatasetException : DatasetException
{
    internal RemoteDatasetException(string message, string url, int status, string? code = null, Exception? inner = null)
        : base(message, inner) => (Url, Status, Code) = (url, status, code);

    /// <summary>The address of the server.</summary>
    public string Url { get; }

    /// <summary>The HTTP status it answered with; 0 when no answer came.</summary>
    public int Status { get; }

    /// <summary>The code the server gave for the failure.</summary>
    public string? Code { get; }
}

/// <summary>
/// No data server answers at the address: no connection, no answer in time, or something else that answers there. Whether a write
/// that got no answer was done is not known.
/// </summary>
public class RemoteDatasetUnreachableException : RemoteDatasetException
{
    internal RemoteDatasetUnreachableException(string message, string url, int status, string? code = null, Exception? inner = null)
        : base(message, url, status, code, inner)
    {
    }

    /// <summary>
    /// Whether the server may have received the request, and done what it says. False when there was no connection. Nothing is sent
    /// again by itself, so after a write read back what is stored.
    /// </summary>
    public bool MayHaveRun { get; internal init; }
}

/// <summary>The server refused the token: 401 or 403.</summary>
public class RemoteDatasetUnauthorizedException : RemoteDatasetException
{
    internal RemoteDatasetUnauthorizedException(string message, string url, int status, string? code = null)
        : base(message, url, status, code)
    {
    }
}
