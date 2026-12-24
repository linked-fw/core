<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Dataset;
use Linked\Dispatch;
use Linked\Encoding\Contexts;
use Linked\Exception\QueryException;
use Linked\Json\JsonObject;
use Linked\Json\JsonWriter;
use Linked\LinkedStorage;
use Linked\Meta\NodeShape;
use Linked\QueryFeature;
use Linked\Transaction;

/**
 * Anything that can be written as DSL-JSON and sent. No method changes a query: each gives a new one.
 *
 * @implements \IteratorAggregate<never, never>
 */
abstract class Query implements \IteratorAggregate, \JsonSerializable
{
    use ExplainsMistakes;

    private ?string $transaction = null;

    /** The query as DSL-JSON, ready to send. */
    final public function toJson(): string
    {
        return JsonWriter::write($this->envelope());
    }

    /**
     * The query as DSL-JSON with the nodes that its contexts have now, for a place that does not know them.
     *
     * @internal
     */
    final public function toJsonWithNodes(): string
    {
        return JsonWriter::write(Contexts::filled($this->envelope()));
    }

    private function envelope(): JsonObject
    {
        return new JsonObject([
            ...$this->encode()->members,
            ...($this->transaction === null ? [] : ['txId' => $this->transaction]),
        ]);
    }

    /** The query as part of a transaction that is open in the dataset. This comes last: a finished query is sent in one. */
    final public function inTransaction(string $id): static
    {
        if ($id === '') {
            throw new QueryException('A transaction id cannot be empty.');
        }
        if ($this->transaction !== null && $this->transaction !== $id) {
            throw new QueryException(\sprintf('This query is part of transaction "%s" already; it cannot also be sent in "%s".', $this->transaction, $id));
        }
        if ($this->transaction === $id) {
            return $this;
        }
        $query = clone $this;
        $query->transaction = $id;

        return $query;
    }

    /** A query is not its answer: in the response of a web application it would be an empty one. */
    final public function jsonSerialize(): never
    {
        throw new QueryException('This is a query, not its answer. Send it first: ->exec(). For its own JSON, use ->toJson().');
    }

    public function __get(string $name): never
    {
        throw new QueryException(\sprintf('This is a query, not its answer, so it has no "%s". Send it first: ->exec().', $name));
    }

    /** For `$query->name ?? …`, which would pass over the mistake. */
    public function __isset(string $name): never
    {
        $this->__get($name);
    }

    /** @internal */
    abstract protected function encode(): JsonObject;

    /** The shape it is about, which says where it goes; null when it is about nodes of any shape. */
    abstract public function shape(): ?NodeShape;

    /**
     * What a dataset has to support to answer it.
     *
     * @internal
     *
     * @return list<QueryFeature>
     */
    final public function features(): array
    {
        return [...$this->needs(), ...($this->transaction === null ? [] : [QueryFeature::Transactions])];
    }

    /** Sends the query and gives its answer: to where its shape is stored, or to the dataset or transaction given. */
    abstract public function exec(Dataset|Transaction|null $to = null): mixed;

    /**
     * Calls the method of the dataset that is for this kind of query. {@see Dispatch} checks before
     * whether the dataset supports it.
     *
     * @internal
     */
    abstract public function sendTo(Dataset $dataset): mixed;

    /**
     * Throws for a query that cannot run in a transaction, or runs in one already.
     *
     * @internal
     */
    public function refuseTransaction(): void
    {
        if ($this->transaction !== null) {
            throw new QueryException(\sprintf('This query runs in transaction "%s" already; it cannot run in this one as well.', $this->transaction));
        }
    }

    /** @return list<QueryFeature> */
    protected function needs(): array
    {
        return [];
    }

    /**
     * Sends the query and gives the decoded answer as it is.
     *
     * @internal use `exec()`, which reads it
     */
    final public function send(Dataset|Transaction|null $to): mixed
    {
        $this->refuseWrongAnswer();

        return match (true) {
            $to instanceof Transaction => $to->send($this),
            $to instanceof Dataset => Dispatch::to($to, $this),
            default => LinkedStorage::send($this),
        };
    }

    /**
     * Throws for a query of which the JSON does not say what it asks.
     *
     * @internal
     */
    protected function refuseWrongAnswer(): void {}

    /** Another query, in the transaction that this one is in. */
    final protected function sharingTransaction(self $query): self
    {
        return $this->transaction === null ? $query : $query->inTransaction($this->transaction);
    }

    /** A step or a query made from this one would run outside the transaction in core. */
    final protected function refuseInTransaction(): void
    {
        if ($this->transaction !== null) {
            throw new QueryException(\sprintf('This query is in transaction "%s", and that comes last: finish the query first, then ->inTransaction(…).', $this->transaction));
        }
    }

    public function __clone()
    {
        $this->refuseInTransaction();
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
