<?php

declare(strict_types=1);

namespace Linked\Tests\Corpus;

use Linked\Dataset;
use Linked\Query\Query;
use Linked\Query\Triples;
use Linked\Transaction;

/** The queries of the contract as they are written in this library. */
final class Queries
{
    /** @return array<string, \Closure(): mixed> by the id of the case */
    public static function written(string $directory): array
    {
        $cases = [];
        foreach (glob(__DIR__ . '/' . $directory . '/*.php') ?: [] as $file) {
            $queries = require $file;
            \assert(\is_array($queries));
            foreach ($queries as $name => $query) {
                \assert($query instanceof \Closure);
                $cases[basename($file, '.php') . '/' . $name] = $query;
            }
        }

        return $cases;
    }

    /**
     * Runs the query of a case, and gives its answer.
     *
     * @param (\Closure(): void)|null $between runs after the query is made, and before it is sent
     */
    public static function run(string $id, Dataset|Transaction|null $to, ?\Closure $between = null): mixed
    {
        static $cases = null;
        $cases ??= [...self::written('cases'), ...self::written('refused')];
        \assert(\is_array($cases) && ($cases[$id] ?? null) instanceof \Closure);
        $query = $cases[$id]();
        if ($between !== null) {
            $between();
        }

        return match (true) {
            // As it is: the contract sends some that are not real.
            $query instanceof Triples => $query->send($to),
            $query instanceof Query => $query->exec($to),
            $query instanceof \Closure => $query($to),
            default => throw new \UnexpectedValueException($id . ' cannot be run.'),
        };
    }
}
