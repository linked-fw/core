<?php

declare(strict_types=1);

namespace Linked;

use Linked\Exception\QueryException;
use Linked\Exception\ShapeException;
use Linked\Exception\TransactionEndedException;
use Linked\Meta\NodeShape;
use Linked\Query\AskQuery;
use Linked\Query\Delete;
use Linked\Query\Query;
use Linked\Query\Triples;

/**
 * Which dataset the queries of which shape go to. Said once, where the application starts:
 *
 *     LinkedStorage::setDefaultDataset($people);
 *     LinkedStorage::setDatasetForShapes($library, [Book::class, Author::class]);
 *
 * It belongs to the process, so in a worker that serves many requests it stays from one to the next. Do not
 * change it for one request: give `exec($dataset)` the dataset instead. {@see reset()} forgets everything.
 */
final class LinkedStorage
{
    private static ?Dataset $default = null;

    /** @var array<string, Dataset> by the IRI of the shape */
    private static array $pinned = [];

    /** @var list<array{Transaction, \WeakReference<\Fiber<mixed, mixed, mixed, mixed>>|null}> those whose function runs, each with the fiber it does so in */
    private static array $running = [];

    public static function isInitialised(): bool
    {
        return self::$default !== null;
    }

    public static function getDefaultDataset(): ?Dataset
    {
        return self::$default;
    }

    /** The dataset for every shape that has none of its own; null for none. Nothing is sent to it yet. */
    public static function setDefaultDataset(?Dataset $dataset): void
    {
        self::$default = $dataset;
    }

    /**
     * The dataset for these shapes and those that extend them, also for those with the same IRI in a
     * {@see ShapeCatalog}. A shape that only a catalog has is given by its IRI.
     *
     * @param list<class-string<Shape>|string> $shapes
     */
    public static function setDatasetForShapes(Dataset $dataset, array $shapes): void
    {
        // All are read before any is set, so that a class that is no shape is refused as a whole.
        foreach (array_map(self::iri(...), $shapes) as $iri) {
            self::$pinned[$iri] = $dataset;
        }
    }

    /**
     * Takes back {@see setDatasetForShapes()} for one shape.
     *
     * @param class-string<Shape>|string $shape
     */
    public static function unsetDatasetForShape(string $shape): void
    {
        unset(self::$pinned[self::iri($shape)]);
    }

    /** @return list<Dataset> each once, the default first */
    public static function getDatasets(): array
    {
        $datasets = [];
        foreach ([self::$default, ...array_values(self::$pinned)] as $dataset) {
            if ($dataset !== null) {
                $datasets[spl_object_id($dataset)] = $dataset;
            }
        }

        return array_values($datasets);
    }

    /**
     * The dataset that queries for a shape go to: its own, else that of the nearest shape it extends, else the
     * default.
     *
     * @param class-string<Shape> $shape
     */
    public static function getDatasetForShapeClass(string $shape): ?Dataset
    {
        return self::datasetOf(Shapes::of($shape));
    }

    /** Forgets all datasets. For tests, and for a worker that starts over. */
    public static function reset(): void
    {
        self::$default = null;
        self::$pinned = [];
    }

    /**
     * Opens a transaction, to end with `commit()` or `rollback()`. Queries run in it with `exec($transaction)`.
     * {@see transaction()} ends it by itself. One that is open already does not hold it: of that there is a warning,
     * inside the function of `transaction()`.
     */
    public static function begin(): Transaction
    {
        self::noticeInside();

        return new Transaction();
    }

    /**
     * Runs a function in a transaction: committed when it returns, rolled back when it throws. The exception it
     * ends with is that of the function, or of the commit. Only when it is not known whether something was kept, one of
     * another kind than {@see QueryException} is the `getPrevious()` of one that says so with `$outcomeUnknown`.
     *
     * @template T
     *
     * @param \Closure(Transaction): T $run
     *
     * @return T
     */
    public static function transaction(\Closure $run): mixed
    {
        self::noticeInside();
        $transaction = new Transaction();
        /** @var \Fiber<mixed, mixed, mixed, mixed>|null $fiber */
        $fiber = \Fiber::getCurrent();
        // Held here, a fiber that nobody else holds would never be dropped, and its transaction stay open.
        self::$running[] = [$transaction, $fiber === null ? null : \WeakReference::create($fiber)];
        try {
            $result = $run($transaction);
            if ($transaction->state() === TransactionState::Open) {
                $transaction->commit();
            } elseif ($transaction->failure() !== null) {
                throw new TransactionEndedException(
                    \sprintf('A query of the transaction failed, and the function returned as if it had not. The transaction %s.', $transaction->outcome()),
                    previous: $transaction->failure(),
                );
            }

            return $result;
        } catch (\Throwable $error) {
            throw $transaction->isUnclear() ? self::withUnknownOutcome($error) : $error;
        } finally {
            self::$running = array_values(array_filter(self::$running, static fn(array $running) => $running[0] !== $transaction));
            // After an exception, and also when it runs in a fiber that is dropped, where no `catch` is reached.
            if ($transaction->state() === TransactionState::Open) {
                $transaction->rollback();
            }
        }
    }

    /** Whatever ended the function: what it wrote may be there, and the caller has to be able to tell. */
    private static function withUnknownOutcome(\Throwable $error): \Throwable
    {
        if ($error instanceof QueryException) {
            $error->settle(true);

            return $error;
        }

        return new QueryException(\sprintf('%s. It ended the function of a transaction of which no clear answer came: what that wrote may have been kept all the same.', rtrim($error->getMessage(), '.') ?: $error::class), $error, outcomeUnknown: true);
    }

    /** A transaction is opened while the function of another runs. */
    private static function noticeInside(): void
    {
        $around = self::around();
        if ($around !== []) {
            end($around)->noticeInside();
        }
    }

    /** @return list<Transaction> those whose function runs now, in this fiber */
    private static function around(): array
    {
        $around = [];
        foreach (self::$running as [$transaction, $fiber]) {
            if ($fiber?->get() === \Fiber::getCurrent()) {
                $around[] = $transaction;
            }
        }

        return $around;
    }

    /**
     * Sends a query to the dataset it belongs to, and gives the answer as decoded JSON.
     *
     * @internal
     */
    public static function send(Query $query): mixed
    {
        foreach (self::around() as $transaction) {
            $transaction->noticeOutside($query);
        }
        if ($query->shape() === null) {
            if ($query instanceof Triples) {
                return self::readTriples($query);
            }
            if ($query instanceof AskQuery) {
                return self::askAny($query);
            }
        }

        return Dispatch::to(self::datasetFor($query), $query);
    }

    /**
     * The one dataset a query belongs to.
     *
     * @internal
     */
    public static function datasetFor(Query $query): Dataset
    {
        $shape = $query->shape();
        if ($shape !== null) {
            return self::datasetOf($shape) ?? throw self::none();
        }
        $datasets = self::all();
        if (\count($datasets) > 1) {
            throw new QueryException(\sprintf(
                $query instanceof Delete
                    ? 'Shape::delete() deletes nodes whatever their type, in the whole of one dataset, and there are %d. Say which: ->exec($dataset). Nothing was sent.'
                    : 'A question without a shape can be about any of the %d datasets, and a transaction has to know which. Ask it of a shape, or send it with ->exec($dataset).',
                \count($datasets),
            ));
        }

        return $datasets[0];
    }

    private static function datasetOf(NodeShape $shape): ?Dataset
    {
        foreach ($shape->lineage() as $ancestor) {
            $dataset = self::$pinned[$ancestor->id] ?? self::$pinned[$shape->catalog?->missingParent($ancestor->id) ?? ''] ?? null;
            if ($dataset !== null) {
                return $dataset;
            }
        }

        return self::$default;
    }

    /** @param class-string<Shape>|string $shape */
    private static function iri(string $shape): string
    {
        return match (true) {
            is_a($shape, Shape::class, true) => Shapes::of($shape)->id,
            str_contains($shape, ':') => $shape,
            default => throw new ShapeException(\sprintf('"%s" is no shape class, and no IRI of a shape.', $shape)),
        };
    }

    /** Whether any dataset has the node; asks one after the other until one has. */
    private static function askAny(AskQuery $query): bool
    {
        foreach (self::all() as $dataset) {
            if (AskQuery::read(Dispatch::to($dataset, $query))) {
                return true;
            }
        }

        return false;
    }

    /**
     * What all datasets have, up to the limit. Each is known to support it before the first is asked.
     *
     * @return list<mixed>
     */
    private static function readTriples(Triples $query): array
    {
        $datasets = self::all();
        foreach ($datasets as $dataset) {
            Dispatch::check($dataset, $query);
        }
        $found = [];
        foreach ($datasets as $dataset) {
            $found = $query->join($found, $query->sendTo($dataset));
            if ($query->isComplete($found)) {
                break;
            }
        }

        return $found;
    }

    /** @return non-empty-list<Dataset> */
    private static function all(): array
    {
        $datasets = self::getDatasets();

        return $datasets === [] ? throw self::none() : $datasets;
    }

    private static function none(): QueryException
    {
        return new QueryException('There is no dataset to send this to. Set one where the application starts, LinkedStorage::setDefaultDataset($dataset), or give it to the call.');
    }
}
