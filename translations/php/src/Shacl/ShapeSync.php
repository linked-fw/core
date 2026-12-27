<?php

declare(strict_types=1);

namespace Linked\Shacl;

use Linked\Dataset;
use Linked\Exception\LinkedException;
use Linked\Exception\RemoteDatasetException;
use Linked\Exception\ResultException;
use Linked\Exception\ShapeException;
use Linked\Meta;
use Linked\Ontology\Graphs;
use Linked\RemoteDataset;
use Linked\Shape;
use Linked\Shapes;

/**
 * Writes the registered shapes to the default graph of a store, one by one. {@see ShapeGraphs} is the sync to use
 * first: it writes them as whole graphs, which works through a data server too. This one is for a dataset with
 * direct access to its store.
 *
 *     ShapeSync::one(Person::class);
 *
 *     foreach (ShapeSync::all() as $task) {
 *         $task->run();
 *     }
 *
 * With each shape goes a hash of what was written, and one that has not changed is not written again. The hash
 * does not notice when something else changed the shape in the store; `force: true` writes it whatever it says.
 *
 * A write first deletes the shape and keeps what points to it (`keepIncoming`). The data server behind a
 * {@see RemoteDataset} takes that from no client. The error says so, and nothing is written.
 */
final class ShapeSync
{
    /**
     * Writes one shape, if it changed.
     *
     * @param class-string<Shape>|string $shape   a shape class, or the IRI of a registered shape
     * @param Dataset|null               $dataset the default one when it is left out
     *
     * @return bool whether it was written
     */
    public static function one(string $shape, ?Dataset $dataset = null, bool $force = false): bool
    {
        $shape = str_contains($shape, ':') ? Shapes::byIri($shape) : Shapes::of(self::shapeClass($shape));
        if (Shapes::isBuiltIn($shape) || !Shapes::isPublished($shape)) {
            throw new ShapeException(\sprintf('%s is of core\'s own package, whose shapes are not written one by one. ShapeSync::all() writes the built-in ones.', $shape->name));
        }
        self::refuseCollisions($shape, Shapes::tryByIri(...));
        if (!$force && (self::storedHashes([$shape], $dataset)[$shape->id] ?? null) === ShapeHash::of($shape)) {
            return false;
        }
        self::write($shape, $dataset);

        return true;
    }

    /**
     * What has to be written to bring the store up to date with the registered shapes, the built-in ones
     * included. Reads the store, and writes nothing until the tasks are run.
     *
     * @param Dataset|null $dataset the default one when it is left out
     *
     * @return list<SyncTask> one for each shape that changed, and for each one to delete
     */
    public static function all(?Dataset $dataset = null, OrphanScope $orphans = OrphanScope::None, bool $force = false): array
    {
        $shapes = [];
        foreach (Shapes::all() as $shape) {
            if (Shapes::isPublished($shape)) {
                $shapes[$shape->id] = $shape;
            }
        }
        if ($orphans === OrphanScope::All && array_filter($shapes, static fn(Meta\NodeShape $shape) => !Shapes::isBuiltIn($shape)) === []) {
            throw new ShapeException('Only the shapes that Linked brings itself are registered, so this would delete every other shape in the store. Register yours first: Shapes::discover(__DIR__ . \'/Shapes\', namespace: \'Acme\Shapes\').');
        }
        foreach ($shapes as $shape) {
            self::refuseCollisions($shape, static fn(string $iri) => $shapes[$iri] ?? null);
        }
        $stored = $force ? [] : self::storedHashes(array_values($shapes), $dataset);
        $tasks = [];
        foreach ($shapes as $shape) {
            if ($force || ($stored[$shape->id] ?? null) !== ShapeHash::of($shape)) {
                $tasks[] = new SyncTask($shape->id, false, static fn() => self::write($shape, $dataset));
            }
        }
        foreach ($orphans === OrphanScope::None ? [] : self::orphans($shapes, $orphans, $dataset) as $iri) {
            $tasks[] = new SyncTask($iri, true, static function () use ($iri, $dataset): void {
                NodeShape::delete($iri)->send($dataset);
            });
        }

        return $tasks;
    }

    /** The delete takes along all that the shape owns, so nothing is left of what was removed from it. */
    private static function write(Meta\NodeShape $shape, ?Dataset $dataset): void
    {
        try {
            $data = ShapeData::of($shape)->complete();
            $create = NodeShape::create([...$data, 'shapeHash' => ShapeHash::ofData($data, $shape->id)])->withId($shape->id);
            // Written before the delete is sent, so that what cannot be written leaves the store as it is.
            $create->toJson();
        } catch (LinkedException $error) {
            throw new ShapeException(\sprintf('%s cannot be stored, and the store is as it was: %s', $shape->name, $error->getMessage()), previous: $error);
        }
        self::deleteKeepingIncoming($shape->id, $dataset);
        $create->send($dataset);
    }

    /** @internal */
    public static function deleteKeepingIncoming(string $iri, ?Dataset $dataset): void
    {
        try {
            NodeShape::delete($iri)->keepingIncoming()->send($dataset);
        } catch (RemoteDatasetException $error) {
            throw \in_array($error->status, [400, 403], true) ? new ShapeException(\sprintf(
                'A data server lets no client take <%s> out of the default graph and keep what points to it, so that shape is as it was. ShapeGraphs::sync() writes shapes through a data server, as whole graphs. What is in the default graph can only be changed by a program with direct access to the store. The server said: %s',
                $iri,
                $error->getMessage(),
            ), previous: $error) : $error;
        }
    }

    /**
     * @internal
     *
     * @param list<Meta\NodeShape> $shapes
     *
     * @return array<string, string> the hashes in the store, by the IRI of the shape
     */
    public static function storedHashes(array $shapes, ?Dataset $dataset): array
    {
        if ($shapes === []) {
            return [];
        }
        $rows = NodeShape::select(static fn($s) => $s->shapeHash)->forAll(array_column($shapes, 'id'))->from(Graphs::default)->send($dataset);
        $hashes = [];
        // A shape of which the hash cannot be read is written again, so no answer is a wrong one.
        foreach (\is_array($rows) ? $rows : [] as $row) {
            if (\is_array($row) && \is_string($row['id'] ?? null) && \is_string($row['shapeHash'] ?? null)) {
                $hashes[$row['id']] = $row['shapeHash'];
            }
        }

        return $hashes;
    }

    /**
     * @param array<string, Meta\NodeShape> $shapes those that are written
     *
     * @return list<string> the IRIs of the shapes in the store to delete
     */
    private static function orphans(array $shapes, OrphanScope $scope, ?Dataset $dataset): array
    {
        $kept = $shapes;
        $namespaces = [];
        foreach ($shapes as $shape) {
            $kept += array_fill_keys(ShapeData::constraintIris($shape), $shape);
            if (!Shapes::isBuiltIn($shape)) {
                $namespaces[self::namespace($shape->id)] = true;
            }
        }
        // `null` is an answer without rows.
        $rows = NodeShape::select()->from(Graphs::default)->send($dataset) ?? [];
        $iris = array_map(static fn(mixed $row): string => \is_array($row) && \is_string($row['id'] ?? null)
            ? $row['id']
            : throw new ResultException('The shapes in the store cannot be read: a row has no `id`.'), \is_array($rows) ? $rows : [$rows]);

        return array_values(array_filter(
            $iris,
            static fn(string $iri) => !isset($kept[$iri]) && ($scope === OrphanScope::All || isset($namespaces[self::namespace($iri)])),
        ));
    }

    /** An IRI up to its last `/` or `#`. */
    private static function namespace(string $iri): string
    {
        return preg_replace('~[^/#]*$~D', '', $iri) ?? $iri;
    }

    /** @param \Closure(string): (Meta\NodeShape|null) $find */
    private static function refuseCollisions(Meta\NodeShape $shape, \Closure $find): void
    {
        foreach (ShapeData::constraintIris($shape) as $iri) {
            $other = $find($iri);
            if ($other !== null) {
                throw new ShapeException(\sprintf('%s has the IRI %s, which is that of the constraint a sync makes for what %s owns. Give it another name.', $other->class, $iri, $shape->name));
            }
        }
    }

    /** @return class-string<Shape> */
    private static function shapeClass(string $class): string
    {
        return is_a($class, Shape::class, true) ? $class : throw new ShapeException(\sprintf('"%s" is no shape class, and no IRI of a shape.', $class));
    }
}
