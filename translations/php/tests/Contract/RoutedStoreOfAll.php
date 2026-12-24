<?php

declare(strict_types=1);

namespace Linked\Tests\Contract;

use Linked\GraphDataset;
use Linked\Query\Query;

final class RoutedStoreOfAll extends RoutedStoreOfTransactions implements GraphDataset
{
    public function graphQuery(Query $query): mixed
    {
        return $this->exchanges->ask($this->name, 'graphQuery', $query->toJson());
    }
}
