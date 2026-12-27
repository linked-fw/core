<?php

declare(strict_types=1);

namespace Linked;

use Linked\Query\Create;
use Linked\Query\Delete;
use Linked\Query\Query;
use Linked\Query\Update;
use Linked\Query\Upsert;

/**
 * Where queries go: a store, or a server that has one.
 *
 * Each method gets a query, of which `toJson()` is the DSL-JSON, and gives the answer as decoded JSON: what
 * `json_decode($answer, true)` gives. One that cannot answer throws; an empty answer means there is nothing.
 */
interface Dataset
{
    /** @return list<QueryFeature|string> what it can answer besides selects, counts and changes; the functions of a query extension by its name */
    public function supports(): array;

    /** A select, a count, a question or a read of triples. */
    public function readQuery(Query $query): mixed;

    /** @param Create<covariant Shape> $query */
    public function createQuery(Create $query): mixed;

    /** @param Update<covariant Shape>|Upsert<covariant Shape> $query */
    public function updateQuery(Update|Upsert $query): mixed;

    /** @param Delete<covariant Shape> $query */
    public function deleteQuery(Delete $query): mixed;
}
