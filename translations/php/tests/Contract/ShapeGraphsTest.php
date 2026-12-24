<?php

declare(strict_types=1);

namespace Linked\Tests\Contract;

use Linked\Shacl\ShapeGraphs;

/** The shapes of packages written as whole graphs, to one store and along the routing. */
final class ShapeGraphsTest extends SyncTestCase
{
    public static function cases(): iterable
    {
        return self::casesOf('shapes');
    }

    protected function sync(array $options, RoutedStore $store): \JsonSerializable
    {
        return ShapeGraphs::sync(
            $store,
            $options['packages'] ?? null,
            $options['appShapes']['graph'] ?? null,
            $options['appShapes']['package'] ?? null,
            $options['force'] ?? false,
            ($options['orphanScope'] ?? 'none') === 'all',
        );
    }

    protected function syncRouted(array $options): object
    {
        return ShapeGraphs::syncRouted(
            $options['packages'] ?? null,
            $options['appShapes']['graph'] ?? null,
            $options['appShapes']['package'] ?? null,
            $options['force'] ?? false,
            ($options['orphanScope'] ?? 'none') === 'all',
            $options['prune'] ?? true,
        );
    }
}
