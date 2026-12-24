<?php

declare(strict_types=1);

namespace Linked\Tests\Contract;

use Linked\GraphDataset;
use Linked\Query\Create;
use Linked\Query\Delete;
use Linked\Query\Query;
use Linked\Query\Update;
use Linked\Query\Upsert;
use Linked\QueryFeature;

/** Hands every query on, also what the dataset behind it does not list, and keeps the answer as it came. */
final class PassedOn implements GraphDataset
{
    public mixed $answer = null;

    public function __construct(private readonly GraphDataset $dataset) {}

    public function supports(): array
    {
        return QueryFeature::cases();
    }

    public function readQuery(Query $query): mixed
    {
        return $this->answer = $this->dataset->readQuery($query);
    }

    public function createQuery(Create $query): mixed
    {
        return $this->answer = $this->dataset->createQuery($query);
    }

    public function updateQuery(Update|Upsert $query): mixed
    {
        return $this->answer = $this->dataset->updateQuery($query);
    }

    public function deleteQuery(Delete $query): mixed
    {
        return $this->answer = $this->dataset->deleteQuery($query);
    }

    public function graphQuery(Query $query): mixed
    {
        return $this->answer = $this->dataset->graphQuery($query);
    }
}
