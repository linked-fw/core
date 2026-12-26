<?php

declare(strict_types=1);

namespace Linked\Tests\Contract;

use Linked\Dataset;
use Linked\Query\Create;
use Linked\Query\Delete;
use Linked\Query\Query;
use Linked\Query\Update;
use Linked\Query\Upsert;
use Linked\QueryFeature;

/** A dataset that is asked what the contract says it is asked. */
class RoutedStore implements Dataset, \Stringable
{
    /** @param list<QueryFeature|string> $supports */
    final public function __construct(
        public readonly string $name,
        private readonly array $supports,
        protected readonly Exchanges $exchanges,
    ) {}

    /**
     * @param list<string> $supports
     * @param list<string> $without  the methods it does not have
     */
    public static function named(string $name, array $supports, array $without, Exchanges $exchanges, ?string $dataRoot = null): self
    {
        $class = match ($without) {
            [] => RoutedStoreOfAll::class,
            ['graphQuery'] => RoutedStoreOfTransactions::class,
            default => throw new \UnexpectedValueException('No dataset is without ' . implode(', ', $without)),
        };

        if ($dataRoot !== null) {
            $store = new RoutedStoreWithRoot($name, array_map(static fn(string $feature) => QueryFeature::tryFrom($feature) ?? $feature, $supports), $exchanges);
            $store->root = $dataRoot;

            return $store;
        }

        return new $class($name, array_map(static fn(string $feature) => QueryFeature::tryFrom($feature) ?? $feature, $supports), $exchanges);
    }

    public function supports(): array
    {
        return $this->supports;
    }

    public function readQuery(Query $query): mixed
    {
        return $this->exchanges->ask($this->name, 'readQuery', $query->toJson());
    }

    public function createQuery(Create $query): mixed
    {
        return $this->exchanges->ask($this->name, 'createQuery', $query->toJson());
    }

    public function updateQuery(Update|Upsert $query): mixed
    {
        return $this->exchanges->ask($this->name, 'updateQuery', $query->toJson());
    }

    public function deleteQuery(Delete $query): mixed
    {
        return $this->exchanges->ask($this->name, 'deleteQuery', $query->toJson());
    }

    public function __toString(): string
    {
        return $this->name;
    }
}
