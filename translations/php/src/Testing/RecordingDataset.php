<?php

declare(strict_types=1);

namespace Linked\Testing;

use Linked\Extension\QueryExtensions;
use Linked\GraphDataset;
use Linked\Json\JsonReader;
use Linked\Query\Create;
use Linked\Query\Delete;
use Linked\Query\Query;
use Linked\Query\Update;
use Linked\Query\Upsert;
use Linked\QueryFeature;
use Linked\TransactionDataset;

/** Keeps the queries it is sent, and gives the answers it was given. For tests. */
final class RecordingDataset implements GraphDataset, TransactionDataset
{
    /** @var list<string> the queries as JSON, in the order they came */
    public array $sent = [];

    /** @var list<string> what was done with transactions: `begin t1`, `commit t1`, `rollback t1` */
    public array $transactions = [];

    /** @var list<string> */
    private array $answers;

    private int $opened = 0;

    /** @param string ...$answers JSON, one for each query; when they run out, one that says there is nothing */
    public function __construct(string ...$answers)
    {
        $this->answers = array_values($answers);
    }

    public function supports(): array
    {
        return [...QueryFeature::cases(), ...array_keys(QueryExtensions::all())];
    }

    public function readQuery(Query $query): mixed
    {
        $json = $query->toJson();

        return $this->answer($json, match (true) {
            str_contains($json, '"op":"count"') => 0,
            str_contains($json, '"op":"ask"') => false,
            str_contains($json, '"one":true') => null,
            default => [],
        });
    }

    public function createQuery(Create $query): mixed
    {
        return $this->answer($query->toJson(), ['id' => self::idIn($query, 'data', '__id')]);
    }

    public function updateQuery(Update|Upsert $query): mixed
    {
        return $this->answer($query->toJson(), ['id' => self::idIn($query, 'targetId')]);
    }

    public function deleteQuery(Delete $query): mixed
    {
        $json = $query->toJson();
        $ids = self::member($json, 'ids') ?? [];
        $deleted = array_map(static fn(mixed $id) => ['id' => \is_string($id) ? $id : 'urn:recorded'], \is_array($ids) ? $ids : []);

        return $this->answer($json, ['deleted' => $deleted, 'count' => \count($deleted)]);
    }

    public function graphQuery(Query $query): mixed
    {
        return $this->answer($query->toJson(), ['graph' => 'urn:recorded', 'changed' => true]);
    }

    public function init(): void {}

    public function beginTransaction(): string
    {
        $id = 't' . ++$this->opened;
        $this->transactions[] = 'begin ' . $id;

        return $id;
    }

    public function commit(string $transaction): void
    {
        $this->transactions[] = 'commit ' . $transaction;
    }

    public function rollback(string $transaction): void
    {
        $this->transactions[] = 'rollback ' . $transaction;
    }

    /** The node that a query names, or one that stands for the node it is about. */
    private static function idIn(Query $query, string ...$path): string
    {
        $id = self::member($query->toJson(), ...$path);

        return \is_string($id) ? $id : 'urn:recorded';
    }

    private static function member(string $json, string ...$path): mixed
    {
        $value = json_decode($json, true);
        foreach ($path as $name) {
            $value = \is_array($value) ? $value[$name] ?? null : null;
        }

        return $value;
    }

    private function answer(string $query, mixed $usual): mixed
    {
        $this->sent[] = $query;
        $answer = array_shift($this->answers);

        return $answer === null ? $usual : JsonReader::read($answer);
    }
}
