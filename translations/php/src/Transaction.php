<?php

declare(strict_types=1);

namespace Linked;

use Linked\Exception\QueryException;
use Linked\Exception\TransactionEndedException;
use Linked\Query\Query;

/**
 * Queries that succeed or fail together, opened with {@see LinkedStorage::begin()} or
 * {@see LinkedStorage::transaction()}. A query runs in it with `->exec($transaction)`: it is sent at once, to the
 * dataset of its shape, and what it changes shows outside after the commit only.
 *
 * Each dataset it reaches has a transaction of its own. One that has none runs the queries directly, and with
 * two datasets the whole is not atomic; of both PHP gives a warning.
 *
 * A query that fails rolls everything back.
 */
final class Transaction
{
    /** @var \WeakMap<Dataset, true>|null the datasets without transactions that were warned of */
    private static ?\WeakMap $warned = null;

    private TransactionState $state = TransactionState::Open;
    private ?\Throwable $failure = null;

    /** @var array<int, array{Dataset, string|null}> each dataset with the id of its transaction, if it has one */
    private array $reached = [];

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

    public function commit(): void
    {
        $this->refuseEnded('commit it');
        $open = $this->open();
        $committed = [];
        foreach ($open as [$dataset, $id]) {
            try {
                $dataset->commit($id);
            } catch (\Throwable $error) {
                $this->failure = $error;
                $this->state = $committed === [] ? TransactionState::RolledBack : TransactionState::Failed;
                self::rollbackIn(\array_slice($open, \count($committed)));

                throw $committed === [] ? $error : new QueryException(\sprintf(
                    'The transaction was committed in %s and failed in %s: %s. The datasets together were not atomic.',
                    implode(', ', $committed),
                    Dispatch::nameOf($dataset),
                    rtrim($error->getMessage(), '.'),
                ), previous: $error);
            }
            $committed[] = Dispatch::nameOf($dataset);
        }
        $this->state = TransactionState::Committed;
    }

    /** Undoes everything. A second time does nothing, so a `catch` can always do it. */
    public function rollback(): void
    {
        if ($this->state === TransactionState::RolledBack) {
            return;
        }
        $this->refuseEnded('roll it back');
        $this->state = TransactionState::RolledBack;
        self::rollbackIn($this->open());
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
        try {
            $dataset = LinkedStorage::datasetFor($query);
            $id = $this->reach($dataset);

            return Dispatch::to($dataset, $id === null ? $query : $query->inTransaction($id));
        } catch (\Throwable $error) {
            $this->failure = $error;
            $this->state = TransactionState::RolledBack;
            self::rollbackIn($this->open());

            throw $error;
        }
    }

    /** The id of the transaction in a dataset, opened when this is the first query that goes there. */
    private function reach(Dataset $dataset): ?string
    {
        $key = spl_object_id($dataset);
        if (isset($this->reached[$key])) {
            return $this->reached[$key][1];
        }
        $others = array_map(static fn(array $reached) => Dispatch::nameOf($reached[0]), $this->reached);
        $id = self::holdsTransactions($dataset) ? $dataset->beginTransaction() : null;
        if ($id === '') {
            throw new QueryException(\sprintf('%s opened a transaction without an id.', Dispatch::nameOf($dataset)));
        }
        $this->reached[$key] = [$dataset, $id];
        if ($others !== []) {
            trigger_error(\sprintf(
                'This transaction now reaches %s as well as %s. Each has a transaction of its own, and together they are not atomic.',
                Dispatch::nameOf($dataset),
                implode(', ', $others),
            ), \E_USER_WARNING);
        }

        return $id;
    }

    /** @phpstan-assert-if-true TransactionDataset $dataset */
    private static function holdsTransactions(Dataset $dataset): bool
    {
        if ($dataset instanceof TransactionDataset) {
            $dataset->init();
            if (\in_array(QueryFeature::Transactions, $dataset->supports(), true)) {
                return true;
            }
        }
        self::$warned ??= new \WeakMap();
        if (!isset(self::$warned[$dataset])) {
            self::$warned[$dataset] = true;
            trigger_error(\sprintf('%s does not support transactions. The queries of this one run on it directly, and what they write is not atomic.', Dispatch::nameOf($dataset)), \E_USER_WARNING);
        }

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
    private static function rollbackIn(array $open): void
    {
        foreach ($open as [$dataset, $id]) {
            try {
                $dataset->rollback($id);
            } catch (\Throwable $error) {
                self::mention(\sprintf('%s did not roll back transaction %s, which expires there instead: %s', Dispatch::nameOf($dataset), $id, $error->getMessage()));
            }
        }
    }

    /** A warning on the way out of a failure. A handler that makes exceptions of warnings must not hide that one. */
    private static function mention(string $warning): void
    {
        try {
            trigger_error($warning, \E_USER_WARNING);
        } catch (\Throwable) {
        }
    }

    private function refuseEnded(string $what): void
    {
        if ($this->state !== TransactionState::Open) {
            throw new TransactionEndedException(\sprintf('This transaction %s; you cannot %s.', match (true) {
                $this->state === TransactionState::Committed => 'was committed',
                $this->state === TransactionState::Failed => 'failed to commit in every dataset',
                $this->failure !== null => \sprintf('was rolled back after a failure (%s)', $this->failure->getMessage()),
                default => 'was rolled back',
            }, $what), previous: $this->failure);
        }
    }
}
