using System.Runtime.CompilerServices;

namespace Linked;

/// <summary>How far a transaction is.</summary>
public enum TransactionState
{
    /// <summary>Queries can run in it.</summary>
    Open,

    /// <summary>Its writes last.</summary>
    Committed,

    /// <summary>Its writes are taken back, in every dataset that has transactions.</summary>
    RolledBack,

    /// <summary>
    /// A part of the writes lasts and a part does not: one store committed and another did not, or it was rolled back and a store without
    /// transactions keeps what it was sent. <see cref="DatasetException.MayHaveRun"/> of the error says whether more than that may last.
    /// </summary>
    Failed,

    /// <summary>
    /// Nothing is known to last, and something may: a store gave no clear answer to the commit, or a store without transactions to a write.
    /// Read it back to know.
    /// </summary>
    Unknown,
}

/// <summary>
/// A transaction, begun with <see cref="LinkedStorage.Begin"/>. Each query is sent at once, and the store keeps its writes apart until
/// the commit. A query that fails rolls everything back and ends the transaction.
/// </summary>
/// <remarks>
/// Queries go to the dataset of their shape. When they reach a second one, that has a transaction of its own, and the two together are
/// not atomic. A dataset without transactions runs its queries at once. Both are said with <see cref="LinkedStorage.OnWarning"/>.
/// </remarks>
public sealed class LinkedTransaction : IAsyncDisposable
{
    private static readonly ConditionalWeakTable<IDataset, object> Warned = [];

    private static readonly AsyncLocal<LinkedTransaction?> Block = new();

    private readonly object _gate = new();
    private readonly List<Branch> _branches = [];
    private readonly HashSet<Task> _running = [];
    private readonly HashSet<IDataset> _kept = new(ReferenceEqualityComparer.Instance);
    private readonly HashSet<IDataset> _unclear = new(ReferenceEqualityComparer.Instance);
    private bool _isEnding;
    private bool _isCommitUnclear;
    private bool _isRolledBack;
    private int _isPassed;
    private Task? _rollback;

    internal LinkedTransaction()
    {
    }

    /// <summary>How far the transaction is.</summary>
    public TransactionState State { get; private set; }

    /// <summary>What ended the transaction: a query or a commit that failed. Null while it is open, and when it ended as asked.</summary>
    public Exception? Failure { get; private set; }

    /// <summary>
    /// Makes the writes last, once the queries that still run are done. With several datasets, one after the other: when one refuses,
    /// those after it are rolled back.
    /// </summary>
    /// <param name="cancellationToken">Looked at before the commit begins. After that it runs to its end.</param>
    /// <exception cref="TransactionEndedException">The transaction has ended, also because a query failed.</exception>
    /// <exception cref="DatasetException">One dataset has committed, and a later one refused.</exception>
    public async Task CommitAsync(CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        lock (_gate)
        {
            RequireOpen("commit it");
            _isEnding = true;
        }

        await WaitAsync().ConfigureAwait(false);
        if (Failure is not null)
        {
            throw Ended("commit it");
        }

        var opened = await OpenedAsync().ConfigureAwait(false);
        for (var i = 0; i < opened.Count; i++)
        {
            var (dataset, id) = opened[i];
            try
            {
                await dataset.CommitAsync(id, CancellationToken.None).ConfigureAwait(false);
            }
            catch (Exception error)
            {
                // The one that refused as well: it may have kept the transaction. One that may have committed has nothing to say to that.
                _isCommitUnclear = DatasetException.MayBeStored(error);
                await RollBackAsync(opened.Skip(i), _isCommitUnclear ? dataset : null).ConfigureAwait(false);
                _isRolledBack = i == 0;
                (State, Failure) = (i > 0 ? TransactionState.Failed : Outcome, error);
                if (i == 0)
                {
                    throw;
                }

                throw new DatasetException(
                    $"The transaction is committed in {string.Join(", ", opened.Take(i).Select(o => QueryFeatures.NameOf(o.Dataset)))}, and " +
                    $"{(_isCommitUnclear ? "may be committed or not" : "failed")} in {QueryFeatures.NameOf(dataset)}: {error.Message}",
                    error)
                { MayHaveRun = _isCommitUnclear };
            }
        }

        State = TransactionState.Committed;
    }

    /// <summary>
    /// Takes the writes back, once the queries that still run are done. Does nothing when that has happened already. A dataset that
    /// fails to is said with a warning: the transaction expires there.
    /// </summary>
    /// <exception cref="TransactionEndedException">The transaction is committed.</exception>
    public Task RollbackAsync()
    {
        lock (_gate)
        {
            if (_rollback is null)
            {
                if (_isRolledBack)
                {
                    return Task.CompletedTask;
                }

                RequireOpen("roll it back");
                _isEnding = true;
                _rollback = EndAsync();
            }

            return _rollback;
        }

        async Task EndAsync()
        {
            await Task.Yield();
            await WaitAsync().ConfigureAwait(false);
            if (Close(null))
            {
                await RollBackAsync(await OpenedAsync().ConfigureAwait(false)).ConfigureAwait(false);
            }
        }
    }

    /// <summary>Rolls back, unless the transaction has ended.</summary>
    public async ValueTask DisposeAsync()
    {
        if (State == TransactionState.Open && !(_isEnding && _rollback is null))
        {
            await RollbackAsync().ConfigureAwait(false);
        }
    }

    /// <summary>Whether something may last of which no store has said so.</summary>
    internal bool IsUnclear
    {
        get
        {
            lock (_gate)
            {
                return _isCommitUnclear || _unclear.Count > 0;
            }
        }
    }

    /// <summary>What became of it, for a message.</summary>
    internal string Result
    {
        get
        {
            lock (_gate)
            {
                var failure = Failure is null ? "" : $" ({Failure.Message})";
                return State switch
                {
                    TransactionState.Open => "is ending",
                    TransactionState.Committed => "is committed",
                    TransactionState.Failed when !_isRolledBack => $"is committed in some datasets only{failure}",
                    _ => (_isCommitUnclear ? $"may be committed or not{failure}" : Failure is null ? "was rolled back" : $"was rolled back after a failure{failure}")
                        + Except(_kept, "which has no transactions and keeps what was written")
                        + Except(_unclear, "which has no transactions, gave no clear answer to a write and may keep it"),
                };
            }

            static string Except(HashSet<IDataset> datasets, string why) =>
                datasets.Count == 0 ? "" : $", except in {string.Join(", ", datasets.Select(QueryFeatures.NameOf))}, {why}";
        }
    }

    /// <summary>What is known to last counts for more than what may.</summary>
    private TransactionState Outcome => _kept.Count > 0 ? TransactionState.Failed
        : _isCommitUnclear || _unclear.Count > 0 ? TransactionState.Unknown
        : TransactionState.RolledBack;

    /// <summary>The transaction whose function runs now, for a warning when a query goes past it.</summary>
    internal static LinkedTransaction? Around
    {
        get => Block.Value;
        set => Block.Value = value;
    }

    /// <summary>Says it, once, when a query is run in the block of a transaction and not in the transaction.</summary>
    internal static void WarnOfPassing(LinkedQuery query)
    {
        if (Around is { State: TransactionState.Open } around && query is ITransactional { TransactionId: null } && Interlocked.Exchange(ref around._isPassed, 1) == 0)
        {
            Warning.Write("A query was run inside TransactionAsync, but not in the transaction: write query.ExecAsync(tx). To run it apart on purpose, name the dataset: query.ExecAsync(dataset).");
        }
    }

    /// <summary>Runs a query, on the dataset it is routed to.</summary>
    internal async Task<object?> RunAsync(LinkedQuery query, CancellationToken cancellationToken)
    {
        // A query that cannot be part of a transaction does not end it.
        if (query is not ITransactional { TransactionId: var own })
        {
            throw new QueryException("Reads of triples and queries of whole graphs do not run in a transaction. Run them apart: query.ExecAsync().");
        }

        if (own is not null)
        {
            throw new QueryException($"This query runs in the transaction \"{own}\" already. Leave InTransaction out.");
        }

        var isDone = new TaskCompletionSource();
        var isUnclear = false;
        lock (_gate)
        {
            RequireOpen("run a query in it");
            _running.Add(isDone.Task);
        }

        try
        {
            if (query.IsAnswered)
            {
                return await query.RunAsync(null, cancellationToken).ConfigureAwait(false);
            }

            // A query that is wrong ends it as well: a program that catches the error must not commit the rest.
            var isWrite = QueryText.Read(query.ToJson(), "op") is not (null or "count" or "ask");

            var dataset = query.Route is { } shape ? LinkedStorage.RequireDataset(shape) : LinkedStorage.RequireOnlyDataset("The query");
            var id = await OpenAsync(dataset).ConfigureAwait(false);
            if (State != TransactionState.Open)
            {
                throw Ended("run a query in it");
            }

            if (id is not null || !isWrite)
            {
                return await (id is null ? query : TransactionExtensions.Join(query, id)).RunAsync(dataset, cancellationToken).ConfigureAwait(false);
            }

            try
            {
                var result = await query.RunAsync(dataset, cancellationToken).ConfigureAwait(false);
                Keep(dataset);
                return result;
            }
            catch (Exception error) when (DatasetException.MayBeStored(error))
            {
                // Any other error is a refusal: the write is not kept.
                isUnclear = true;
                Keep(dataset, isUnclear);
                throw;
            }
        }
        catch (UnresolvedContextException)
        {
            // Nothing was sent, as with any other query that is not complete.
            throw;
        }
        catch (Exception error)
        {
            // What got lost in the transaction of a store is taken back with it, whatever the store knows of it.
            (error as DatasetException)?.Settle(isUnclear);
            if (Close(error))
            {
                await RollBackAsync(await OpenedAsync().ConfigureAwait(false)).ConfigureAwait(false);
            }

            throw;
        }
        finally
        {
            lock (_gate)
            {
                _running.Remove(isDone.Task);
            }

            isDone.SetResult();
        }
    }

    /// <summary>The transaction in a dataset, begun with the first query it gets; null when it has none.</summary>
    private Task<string?> OpenAsync(IDataset dataset)
    {
        lock (_gate)
        {
            if (_branches.Find(b => ReferenceEquals(b.Dataset, dataset)) is { } known)
            {
                return known.Id;
            }

            if (_branches.Count > 0)
            {
                Warning.Write(
                    $"A transaction now reaches {QueryFeatures.NameOf(dataset)} as well as {string.Join(", ", _branches.Select(b => QueryFeatures.NameOf(b.Dataset)))}: " +
                    "each has a transaction of its own, and they are not atomic together.");
            }

            var branch = new Branch(dataset, BeginAsync(dataset));
            _branches.Add(branch);
            return branch.Id;
        }
    }

    // Several queries can wait for it, so none of them cancels it.
    private static async Task<string?> BeginAsync(IDataset dataset)
    {
        await Task.Yield();
        if (!dataset.Supports.Contains(QueryFeatures.Transactions))
        {
            // A store on another machine says so once it has been asked.
            await dataset.InitAsync(CancellationToken.None).ConfigureAwait(false);
        }

        if (dataset.Supports.Contains(QueryFeatures.Transactions))
        {
            var id = await dataset.BeginTransactionAsync(CancellationToken.None).ConfigureAwait(false);
            return string.IsNullOrEmpty(id) ? throw new DatasetException($"{QueryFeatures.NameOf(dataset)} began a transaction without an id.") : id;
        }

        if (Warned.TryAdd(dataset, dataset))
        {
            Warning.Write($"{QueryFeatures.NameOf(dataset)} has no transactions: the queries of one run on it at once, and a rollback does not take them back.");
        }

        return null;
    }

    private async Task<List<(IDataset Dataset, string Id)>> OpenedAsync()
    {
        Branch[] branches;
        lock (_gate)
        {
            branches = [.. _branches];
        }

        var opened = new List<(IDataset, string)>();
        foreach (var branch in branches)
        {
            await ((Task)branch.Id).ConfigureAwait(ConfigureAwaitOptions.SuppressThrowing);
            if (branch.Id is { IsCompletedSuccessfully: true, Result: { } id })
            {
                opened.Add((branch.Dataset, id));
            }
        }

        return opened;
    }

    private static async Task RollBackAsync(IEnumerable<(IDataset Dataset, string Id)> opened, IDataset? mayBeCommitted = null)
    {
        foreach (var (dataset, id) in opened)
        {
            try
            {
                await dataset.RollbackAsync(id, CancellationToken.None).ConfigureAwait(false);
            }
            catch (Exception) when (ReferenceEquals(dataset, mayBeCommitted))
            {
                // The error of the commit says it.
            }
            catch (Exception error)
            {
                Warning.Write($"Rolling back the transaction {id} in {QueryFeatures.NameOf(dataset)} failed, so it expires there: {error.Message}");
            }
        }
    }

    private async Task WaitAsync()
    {
        while (true)
        {
            Task[] running;
            lock (_gate)
            {
                running = [.. _running];
            }

            if (running.Length == 0)
            {
                return;
            }

            await Task.WhenAll(running).ConfigureAwait(false);
        }
    }

    /// <summary>Ends an open transaction. Of two failures the first counts.</summary>
    private bool Close(Exception? failure)
    {
        lock (_gate)
        {
            if (State != TransactionState.Open)
            {
                return false;
            }

            _isRolledBack = true;
            (State, Failure) = (Outcome, failure);
            return true;
        }
    }

    /// <summary>Remembers that a dataset without transactions has written, or may have, also when the transaction has ended meanwhile.</summary>
    private void Keep(IDataset dataset, bool isUnclear = false)
    {
        lock (_gate)
        {
            (isUnclear ? _unclear : _kept).Add(dataset);
            if (_isRolledBack)
            {
                State = Outcome;
            }
        }
    }

    private void RequireOpen(string action)
    {
        if (State != TransactionState.Open || _isEnding)
        {
            throw Ended(action);
        }
    }

    private TransactionEndedException Ended(string action) => new($"This transaction {Result}; you cannot {action}.", Failure);

    private sealed record Branch(IDataset Dataset, Task<string?> Id);
}
