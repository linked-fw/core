<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Dataset;
use Linked\Datasets;
use Linked\Exception\QueryException;
use Linked\Json\JsonObject;
use Linked\Json\JsonWriter;

/**
 * Anything that can be written as DSL-JSON and sent. No method changes a query: each gives a new one.
 *
 * @implements \IteratorAggregate<never, never>
 */
abstract class Query implements \IteratorAggregate
{
    use ExplainsMistakes;

    private ?string $transaction = null;

    /** The query as DSL-JSON, ready to send. */
    final public function toJson(): string
    {
        return JsonWriter::write(new JsonObject([
            ...$this->encode()->members,
            ...($this->transaction === null ? [] : ['txId' => $this->transaction]),
        ]));
    }

    /** The query as part of a transaction that is open in the dataset. */
    final public function inTransaction(string $id): static
    {
        if ($id === '') {
            throw new QueryException('A transaction id cannot be empty.');
        }
        if ($this->transaction !== null && $this->transaction !== $id) {
            throw new QueryException(\sprintf('This query is part of transaction "%s" already; it cannot also be sent in "%s".', $this->transaction, $id));
        }
        $query = clone $this;
        $query->transaction = $id;

        return $query;
    }

    /** @internal */
    abstract protected function encode(): JsonObject;

    /** Sends the query and gives the decoded answer. */
    final protected function send(?Dataset $dataset): mixed
    {
        $answer = ($dataset ?? Datasets::default())->send($this->toJson());
        try {
            return json_decode($answer, true, flags: \JSON_THROW_ON_ERROR);
        } catch (\JsonException $error) {
            throw new QueryException(\sprintf('The dataset did not answer with JSON (%s).', $error->getMessage()), previous: $error);
        }
    }

    /** For a query made from this one. */
    final protected function inSameTransaction(self $query): void
    {
        $query->transaction = $this->transaction;
    }

    protected function insteadOfLoop(): string
    {
        return 'Send it first: ->exec().';
    }

    protected function describe(): string
    {
        return 'the query';
    }
}
