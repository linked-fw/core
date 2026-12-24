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

    /// <summary>What the server said was wrong, without the words of this library around it. Null when it said nothing.</summary>
    public string? Detail { get; internal init; }

    /// <summary>
    /// Whether a write or a commit may have been carried out all the same: it was sent, and no answer of the data server itself came back.
    /// Nothing is sent again by itself, so read back what is stored. False when the server refused it, when there was no connection, and
    /// for a read.
    /// </summary>
    public bool MayHaveRun { get; internal init; }
}

/// <summary>
/// No data server answers at the address: no connection, no answer in time, one that broke off, or something else that answers there.
/// <see cref="RemoteDatasetException.MayHaveRun"/> says whether a write may have been carried out.
/// </summary>
public class RemoteDatasetUnreachableException : RemoteDatasetException
{
    internal RemoteDatasetUnreachableException(string message, string url, int status, string? code = null, Exception? inner = null)
        : base(message, url, status, code, inner)
    {
    }
}

/// <summary>The server refused the token: 401 or 403.</summary>
public class RemoteDatasetUnauthorizedException : RemoteDatasetException
{
    internal RemoteDatasetUnauthorizedException(string message, string url, int status, string? code = null)
        : base(message, url, status, code)
    {
    }
}
