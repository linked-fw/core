<?php

declare(strict_types=1);

namespace Linked;

use Linked\Exception\QueryException;
use Linked\Exception\TransactionEndedException;
use Linked\Exception\UnresolvedContextException;
use Linked\Query\Create;
use Linked\Query\Delete;
use Linked\Query\Query;
use Linked\Query\Update;
use Linked\Query\Upsert;
use Linked\Text\Printable;

/**
 * Queries that succeed or fail together, opened with {@see LinkedStorage::begin()} or
 * {@see LinkedStorage::transaction()}. A query runs in it with `->exec($transaction)`: it is sent at once, to the
 * dataset of its shape, and what it changes shows outside after the commit only.
 *
 * Each dataset it reaches has a transaction of its own. One that has none runs the queries directly, and with
 * two datasets the whole is not atomic; of both PHP gives a warning.
 *
 * A query that fails rolls everything back, also one with data that is not valid, which is never sent. Only one with a
 * context that has no value yet leaves the transaction open.
 */
final class Transaction
{
    /** @var \WeakMap<Dataset, true>|null the datasets without transactions that were warned of */
    private static ?\WeakMap $warned = null;

    private TransactionState $state = TransactionState::Open;
    private ?\Throwable $failure = null;

    /** @var array<int, array{Dataset, string|null}> each dataset with the id of its transaction, if it has one */
    private array $reached = [];

    /** @var list<string> */
    private array $warnings = [];

    private bool $hasNoticed = false;

    /** Whether it was ended by a rollback, whatever that could undo. */
    private bool $isRolledBack = false;

    /** Whether its commit got no clear answer. */
    private bool $isCommitUnclear = false;

    /** @var array<int, string> the datasets without transactions that it wrote to */
    private array $kept = [];

    /** @var array<int, string> for each write to such a dataset that has no clear answer, or none yet, the dataset */
    private array $unclear = [];

    /** How many of its queries have no answer yet: with fibers there can be some when another part goes on. */
    private int $waiting = 0;

    /** @var list<string> the datasets that did not carry out the rollback */
    private array $notRolledBack = [];

    /** @internal */
    public function __construct() {}

    public function state(): TransactionState
    {
        return $this->state;
    }

    /** What went wrong, when a query or a commit failed. */
    public function failure(): ?\Throwable
    {
        return $this->failure;
    }

    /**
     * In what this one is less than a transaction. PHP gives these as warnings too, that of a dataset without
     * transactions once; a framework that makes exceptions of warnings does not show them.
     *
     * @return list<string>
     */
    public function warnings(): array
    {
        return $this->warnings;
    }

    public function commit(): void
    {
        $this->refuseEnded('commit it');
        if ($this->waiting > 0) {
            throw new QueryException('A query of this transaction has no answer yet. Wait for that before you commit it.');
        }
        $open = $this->open();
        $committed = [];
        foreach ($open as [$dataset, $id]) {
            // What it is when the commit is given up half way, by a fiber that is dropped.
            $this->state = $committed === [] && $this->kept === [] ? TransactionState::Unknown : TransactionState::Failed;
            try {
                $dataset->commit($id);
            } catch (\Throwable $error) {
                $this->failure = $error;
                $isUnknown = $error instanceof QueryException && $error->outcomeUnknown;
                $this->isCommitUnclear = $isUnknown;
                $this->state = match (true) {
                    $committed !== [] || $this->kept !== [] => TransactionState::Failed,
                    $isUnknown => TransactionState::Unknown,
                    default => TransactionState::RolledBack,
                };
                $this->isRolledBack = $committed === [];
                if ($isUnknown) {
                    try {
                        // When it has not committed, nothing stays open there. The answer proves nothing either way.
                        $dataset->rollback($id);
                    } catch (\Throwable) {
                    }
                }
                $this->rollbackIn(\array_slice($open, \count($committed) + ($isUnknown ? 1 : 0)));

                throw $committed === [] ? $error : new QueryException(\sprintf(
                    $isUnknown
                        ? 'The transaction was committed in %s, and it is not known whether it was in %s: %s. The datasets together were not atomic.'
                        : 'The transaction was committed in %s and failed in %s: %s. The datasets together were not atomic.',
                    implode(', ', $committed),
                    Dispatch::nameOf($dataset),
                    rtrim($error->getMessage(), '.'),
                ), previous: $error, outcomeUnknown: $isUnknown);
            }
            $committed[] = Dispatch::nameOf($dataset);
        }
        $this->state = TransactionState::Committed;
    }

    /**
     * Undoes everything, but for what was written to a dataset without transactions: the state is then `Failed`, or
     * `Unknown` when it is not known whether it was written.
     * A second time does nothing, so a `catch` can always do it.
     */
    public function rollback(): void
    {
        if ($this->isRolledBack) {
            return;
        }
        $this->refuseEnded('roll it back');
        $this->undo();
    }

    public function begin(): never
    {
        throw new QueryException('A transaction cannot have another one inside. Run the queries in this one, ->exec($transaction), or commit it before you begin the next.');
    }

    /** @internal */
    public function send(Query $query): mixed
    {
        $this->refuseEnded('run a query in it');
        $query->refuseTransaction();
        $isSettled = $isDirect = false;
        ++$this->waiting;
        try {
            $dataset = LinkedStorage::datasetFor($query);
            $id = $this->reach($dataset);
            $isDirect = $id === null;
            $answer = $id === null ? $this->sendAtOnce($dataset, $query) : Dispatch::to($dataset, $query->inTransaction($id));
            $isSettled = true;

            return $answer;
        } catch (UnresolvedContextException $error) {
            // Nothing was sent, so there is nothing to undo, and it can be sent again with a value.
            $isSettled = true;

            throw $error;
        } catch (\Throwable $error) {
            if ($error instanceof QueryException && $error->outcomeUnknown && !($isDirect && self::isWrite($query))) {
                // It was a read, or it is rolled back: whatever became of it, nothing stays.
                $error->settle(false);
            }
            $this->failure ??= $error;

            throw $error;
        } finally {
            --$this->waiting;
            // Also when it runs in a fiber that is dropped, where no `catch` is reached.
            if (!$isSettled && $this->state === TransactionState::Open) {
                $this->failure ??= new QueryException('a query was given up before its answer');
                $this->undo();
            }
        }
    }

    /** To a dataset without transactions, which keeps what is written to it. */
    private function sendAtOnce(Dataset $dataset, Query $query): mixed
    {
        if (!self::isWrite($query)) {
            return Dispatch::to($dataset, $query);
        }
        // Before it is sent, for a fiber that is dropped while it waits.
        $this->unclear[] = Dispatch::nameOf($dataset);
        $write = array_key_last($this->unclear);
        try {
            $answer = Dispatch::to($dataset, $query);
        } catch (\Throwable $error) {
            if (!$error instanceof QueryException || !$error->outcomeUnknown) {
                $this->hasLanded($write);
            }

            throw $error;
        }
        $this->kept[spl_object_id($dataset)] = Dispatch::nameOf($dataset);
        $this->hasLanded($write);

        return $answer;
    }

    /** It is known what became of a write. Another part of the program may have ended the transaction meanwhile. */
    private function hasLanded(int $write): void
    {
        unset($this->unclear[$write]);
        if ($this->isRolledBack) {
            $this->state = $this->stateWithoutCommit();
        }
    }

    private static function isWrite(Query $query): bool
    {
        return $query instanceof Create || $query instanceof Update || $query instanceof Upsert || $query instanceof Delete;
    }

    /** @internal whether something of it may have been kept, for lack of a clear answer */
    public function isUnclear(): bool
    {
        return $this->isCommitUnclear || $this->unclear !== [];
    }

    private function undo(): void
    {
        $this->isRolledBack = true;
        $this->state = $this->stateWithoutCommit();
        $this->rollbackIn($this->open());
    }

    private function stateWithoutCommit(): TransactionState
    {
        return match (true) {
            $this->kept !== [] => TransactionState::Failed,
            $this->unclear !== [] => TransactionState::Unknown,
            default => TransactionState::RolledBack,
        };
    }

    /** The id of the transaction in a dataset, opened when this is the first query that goes there. */
    private function reach(Dataset $dataset): ?string
    {
        $key = spl_object_id($dataset);
        if (isset($this->reached[$key])) {
            return $this->reached[$key][1];
        }
        $others = array_map(static fn(array $reached) => Dispatch::nameOf($reached[0]), $this->reached);
        $id = $this->holdsTransactions($dataset) ? $dataset->beginTransaction() : null;
        if ($id === '') {
            throw new QueryException(\sprintf('%s opened a transaction without an id.', Dispatch::nameOf($dataset)));
        }
        $this->reached[$key] = [$dataset, $id];
        if ($others !== []) {
            $this->warn(\sprintf(
                'This transaction now reaches %s as well as %s. Each has a transaction of its own, and together they are not atomic.',
                Dispatch::nameOf($dataset),
                implode(', ', $others),
            ));
        }

        return $id;
    }

    /** @phpstan-assert-if-true TransactionDataset $dataset */
    private function holdsTransactions(Dataset $dataset): bool
    {
        if ($dataset instanceof TransactionDataset) {
            $dataset->init();
            if (\in_array(QueryFeature::Transactions, $dataset->supports(), true)) {
                return true;
            }
        }
        $warned = self::$warned ??= new \WeakMap();
        $this->warn(\sprintf('%s does not support transactions. The queries of this one run on it directly, and what they write is not atomic.', Dispatch::nameOf($dataset)), isset($warned[$dataset]));
        $warned[$dataset] = true;

        return false;
    }

    /** @return list<array{TransactionDataset, string}> */
    private function open(): array
    {
        $open = [];
        foreach ($this->reached as [$dataset, $id]) {
            if ($id !== null && $dataset instanceof TransactionDataset) {
                $open[] = [$dataset, $id];
            }
        }

        return $open;
    }

    /** @param list<array{TransactionDataset, string}> $open */
    private function rollbackIn(array $open): void
    {
        foreach ($open as [$dataset, $id]) {
            try {
                $dataset->rollback($id);
            } catch (\Throwable $error) {
                $this->notRolledBack[] = Dispatch::nameOf($dataset);
                $this->warn(\sprintf('%s did not roll back transaction %s, which expires there instead: %s', Dispatch::nameOf($dataset), Printable::of($id), $error->getMessage()));
            }
        }
    }

    /** What a rollback did: nothing, where a dataset has no transactions, and nothing yet where it did not arrive. */
    private function undone(): string
    {
        return match (true) {
            $this->kept !== [] => \sprintf('ended without a commit, and what it wrote to %s stays', implode(', ', $this->kept)),
            $this->unclear !== [] => \sprintf('ended without a commit, and it is not known whether what it wrote to %s stays', implode(', ', array_unique($this->unclear))),
            $this->notRolledBack !== [] => \sprintf('ended without a commit, and %s did not confirm the rollback: it is undone there when it expires', implode(', ', $this->notRolledBack)),
            default => 'was rolled back',
        };
    }

    private function warn(string $warning, bool $isKnown = false): void
    {
        $this->warnings[] = $warning;
        $isKnown || Warnings::say($warning);
    }

    private function refuseEnded(string $what): void
    {
        if ($this->state !== TransactionState::Open) {
            throw new TransactionEndedException(\sprintf('This transaction %s; you cannot %s.', $this->outcome(), $what), previous: $this->failure);
        }
    }

    /** @internal how it ended, to come after "it" */
    public function outcome(): string
    {
        return match (true) {
            $this->state === TransactionState::Open => 'is open',
            $this->state === TransactionState::Committed => 'was committed',
            $this->state === TransactionState::Failed && !$this->isRolledBack => 'failed to commit in every dataset',
            $this->isCommitUnclear => 'ended without an answer to its commit, so it is not known whether it was committed',
            $this->failure !== null => \sprintf('%s after a failure (%s)', $this->undone(), $this->failure->getMessage()),
            default => $this->undone(),
        };
    }

    /** @internal a query ran while the function of this transaction did, and not in it */
    public function noticeOutside(Query $query): void
    {
        if ($this->state === TransactionState::Open && !$this->hasNoticed) {
            $this->hasNoticed = true;
            $this->warn(\sprintf('A query%s ran outside the transaction that is open around it: it does not see what the transaction wrote, and is not rolled back with it. Send it with ->exec($transaction).', $query->shape() === null ? '' : ' on ' . $query->shape()->name));
        }
    }

    /** @internal another transaction was opened while the function of this one ran */
    public function noticeInside(): void
    {
        if ($this->state === TransactionState::Open) {
            $this->warn('A transaction was opened inside the function of another. The two are independent: it does not see what the outer one wrote, and what it commits stays when the outer one is rolled back. Run the queries in the outer one, ->exec($transaction), if they belong together.');
        }
    }
}
