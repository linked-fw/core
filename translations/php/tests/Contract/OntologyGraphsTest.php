<?php

declare(strict_types=1);

namespace Linked\Tests\Contract;

use Linked\Ontology\OntologyGraphs;
use Linked\Tests\Ontologies;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;

/** The ontologies of packages written as whole graphs, to one store and along the routing. */
final class OntologyGraphsTest extends SyncTestCase
{
    public static function cases(): iterable
    {
        return self::casesOf('ontologies');
    }

    #[Test]
    #[DataProvider('cases')]
    public function it_sends_what_core_sends(array $case): void
    {
        Ontologies::with(
            array_map(static fn(array $one) => [
                $one['package'], $one['name'], $one['namespace'],
                array_map(static fn(string $text) => isset($one['unreadable']) ? null : $text, $one['files'] ?? []),
            ], $case['ontologies'] ?? []),
            fn() => parent::it_sends_what_core_sends($case),
        );
    }

    protected function sync(array $options, RoutedStore $store): \JsonSerializable
    {
        return OntologyGraphs::sync($store, $options['packages'] ?? null, $options['force'] ?? false, ($options['orphanScope'] ?? 'none') === 'all');
    }

    protected function syncRouted(array $options): object
    {
        return OntologyGraphs::syncRouted($options['packages'] ?? null, $options['force'] ?? false, ($options['orphanScope'] ?? 'none') === 'all', $options['prune'] ?? true);
    }
}
