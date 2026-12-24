<?php

declare(strict_types=1);

namespace Linked\Shacl;

use Linked\Dataset;
use Linked\Datasets;
use Linked\Exception\ShapeException;
use Linked\Meta;
use Linked\Ontology\Graphs;
use Linked\Shape;
use Linked\Shapes;

/**
 * Writes the registered shapes to a store, so that others can read them there.
 *
 *     ShapeSync::one(Person::class);
 *
 *     foreach (ShapeSync::all() as $task) {
 *         $task->run();
 *     }
 *
 * With each shape goes a hash of what was written, and one that has not changed is not written again. The hash
 * does not notice when something else changed the shape in the store; `force: true` writes it whatever it says.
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
        $dataset ??= Datasets::default();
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
        $dataset ??= Datasets::default();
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
                $dataset->send(NodeShape::delete($iri)->toJson());
            });
        }

        return $tasks;
    }

    /** The delete takes along all that the shape owns, so nothing is left of what was removed from it. */
    private static function write(Meta\NodeShape $shape, Dataset $dataset): void
    {
        $data = ShapeData::of($shape)->complete();
        $create = NodeShape::create([...$data, 'shapeHash' => ShapeHash::ofData($data, $shape->id)])->withId($shape->id)->toJson();
        $dataset->send(NodeShape::delete($shape->id)->keepingIncoming()->toJson());
        $dataset->send($create);
    }

    /**
     * @param list<Meta\NodeShape> $shapes
     *
     * @return array<string, string> the hashes in the store, by the IRI of the shape
     */
    private static function storedHashes(array $shapes, Dataset $dataset): array
    {
        if ($shapes === []) {
            return [];
        }
        $rows = NodeShape::select(static fn($s) => $s->shapeHash)->forAll(array_column($shapes, 'id'))->from(Graphs::default)->exec($dataset);
        $hashes = [];
        foreach (self::rows($rows) as $id => $row) {
            if (\is_string($row['shapeHash'] ?? null)) {
                $hashes[$id] = $row['shapeHash'];
            }
        }

        return $hashes;
    }

    /**
     * @param array<string, Meta\NodeShape> $shapes those that are written
     *
     * @return list<string> the IRIs of the shapes in the store to delete
     */
    private static function orphans(array $shapes, OrphanScope $scope, Dataset $dataset): array
    {
        $kept = $shapes;
        $namespaces = [];
        foreach ($shapes as $shape) {
            $kept += array_fill_keys(ShapeData::constraintIris($shape), $shape);
            if (!Shapes::isBuiltIn($shape)) {
                $namespaces[self::namespace($shape->id)] = true;
            }
        }
        $rows = self::rows(NodeShape::select()->from(Graphs::default)->exec($dataset));

        return array_values(array_filter(
            array_map(strval(...), array_keys($rows)),
            static fn(string $iri) => !isset($kept[$iri]) && ($scope === OrphanScope::All || isset($namespaces[self::namespace($iri)])),
        ));
    }

    /** @return array<string, array<array-key, mixed>> the rows that are about a node, by its IRI */
    private static function rows(mixed $answer): array
    {
        $rows = [];
        foreach (\is_array($answer) ? $answer : [] as $row) {
            if (\is_array($row) && \is_string($row['id'] ?? null)) {
                $rows[$row['id']] = $row;
            }
        }

        return $rows;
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
