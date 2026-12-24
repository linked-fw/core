<?php

declare(strict_types=1);

namespace Linked\Graph;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Datatype;
use Linked\Exception\QueryException;
use Linked\Node;
use Linked\Query\ContextNode;
use Linked\Query\One;
use Linked\Query\Triples;
use Linked\Shape;
use Linked\Shapes;

/** A named graph's record in the graph registry: name, content hash, load time, sources, who it is attributed to, whether it feeds the class hierarchy. */
#[LinkedShape(
    targetClass: 'http://www.w3.org/ns/sparql-service-description#NamedGraph',
    package: '@_linked/core',
    description: 'A named graph\'s record in the graph registry: name, content hash, load time, sources, who it is attributed to, whether it feeds the class hierarchy. (graph registry, named graph)',
)]
class NamedGraph extends Shape
{
    #[Property(path: new Node('http://www.w3.org/ns/sparql-service-description#name'))]
    public ?Node $name;

    #[Property(path: new Node('https://linked.cm/ont/core/contentHash'), datatype: Datatype::String)]
    public ?string $contentHash;

    #[Property(path: new Node('https://linked.cm/ont/core/feedsHierarchy'))]
    public ?bool $feedsHierarchy;

    #[Property(path: new Node('http://purl.org/dc/terms/modified'))]
    public ?\DateTimeInterface $modified;

    /** @var list<string> */
    #[Property(path: new Node('http://purl.org/dc/terms/source'), datatype: Datatype::String)]
    public array $sources;

    #[Property(path: new Node('http://www.w3.org/ns/prov#wasAttributedTo'))]
    public ?Node $attributedTo;

    /**
     * Makes a graph; `id` is its name.
     *
     * @param array<string, mixed>|\Closure(One<static>): array<string, mixed> $data
     *
     * @return GraphCreate<static>
     */
    final public static function create(array|\Closure $data): GraphCreate
    {
        return (new GraphCreate(Shapes::of(static::class)))->set($data);
    }

    /**
     * Changes the record of a graph. Follow it with `for($graph)`, and with `replaceContent()` or
     * `patchContent()` to change its triples too.
     *
     * @param array<string, mixed>|\Closure(One<static>): array<string, mixed> $data
     *
     * @return GraphUpdate<static>
     */
    final public static function update(array|\Closure $data): GraphUpdate
    {
        return (new GraphUpdate(Shapes::of(static::class)))->set($data);
    }

    /**
     * Other triples instead of those in a graph; its record stays.
     *
     * @return GraphUpdate<static>
     */
    final public static function replaceContent(Node|string $graph, Content $content, ?string $contentHash = null): GraphUpdate
    {
        return (new GraphUpdate(Shapes::of(static::class)))->for($graph)->replaceContent($content, $contentHash);
    }

    /**
     * Some triples more in a graph, some less; its record stays.
     *
     * @param array{insert?: Content, delete?: Content} $patch at least one; they are written in the order given
     *
     * @return GraphUpdate<static>
     */
    final public static function patchContent(Node|string $graph, array $patch, ?string $contentHash = null): GraphUpdate
    {
        return (new GraphUpdate(Shapes::of(static::class)))->for($graph)->patchContent($patch, $contentHash);
    }

    /**
     * Deletes a graph with its record.
     *
     * @return GraphDelete<static>
     */
    final public static function delete(Node|ContextNode|string ...$nodes): GraphDelete
    {
        return (new GraphDelete(Shapes::of(static::class)))->nodes(...$nodes);
    }

    /** The triples in a graph. */
    final public static function readContent(Node|string $graph): Triples
    {
        return Triples::ofGraph($graph, Shapes::of(static::class));
    }

    final public static function upsert(array|\Closure $data): never
    {
        throw new QueryException('A graph is made or changed, not both: use create() or update().');
    }

    final public static function deleteAll(): never
    {
        throw new QueryException('Graphs are deleted one at a time: DraftGraph::delete($graph).');
    }

    final public static function deleteWhere(\Closure|string $condition, mixed ...$comparison): never
    {
        throw new QueryException('Graphs are deleted one at a time: DraftGraph::delete($graph).');
    }
}
