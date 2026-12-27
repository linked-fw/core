<?php

declare(strict_types=1);

namespace Linked\Graph;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Attribute\ObjectProperty;
use Linked\Exception\QueryException;
use Linked\Node;
use Linked\NodeReference;
use Linked\Ontology\LinkedCore;
use Linked\Ontology\Prov;
use Linked\Ontology\Sd;
use Linked\Ontology\Xsd;
use Linked\Query\ContextNode;
use Linked\Query\One;
use Linked\Query\Triples;
use Linked\Shape;
use Linked\Shapes;

/** A named graph's record in the graph registry: name, content hash, load time, sources, who it is attributed to, whether it feeds the class hierarchy. */
#[LinkedShape(
    targetClass: Sd::NamedGraph,
    package: '@_linked/core',
    description: 'A named graph\'s record in the graph registry: name, content hash, load time, sources, who it is attributed to, whether it feeds the class hierarchy. (graph registry, named graph)',
)]
class NamedGraph extends Shape
{
    #[ObjectProperty(path: Sd::name)]
    public ?Node $name;

    #[LiteralProperty(path: LinkedCore::contentHash, datatype: Xsd::string)]
    public ?string $contentHash;

    #[LiteralProperty(path: LinkedCore::feedsHierarchy)]
    public ?bool $feedsHierarchy;

    #[LiteralProperty(path: new Node('http://purl.org/dc/terms/modified'))]
    public ?\DateTimeInterface $modified;

    /** @var list<string> */
    #[LiteralProperty(path: new Node('http://purl.org/dc/terms/source'), datatype: Xsd::string)]
    public array $sources;

    #[ObjectProperty(path: Prov::wasAttributedTo)]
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
    final public static function replaceContent(NodeReference|string $graph, Content $content, ?string $contentHash = null): GraphUpdate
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
    final public static function patchContent(NodeReference|string $graph, array $patch, ?string $contentHash = null): GraphUpdate
    {
        return (new GraphUpdate(Shapes::of(static::class)))->for($graph)->patchContent($patch, $contentHash);
    }

    /**
     * Deletes a graph with its record.
     *
     * @return GraphDelete<static>
     */
    final public static function delete(NodeReference|ContextNode|string|array $nodes): GraphDelete
    {
        return (new GraphDelete(Shapes::of(static::class)))->nodes($nodes);
    }

    /** The triples in a graph. */
    final public static function readContent(NodeReference|string $graph): Triples
    {
        return Triples::ofGraph($graph, Shapes::of(static::class));
    }

    final public static function upsert(array|\Closure $data): never
    {
        throw new QueryException('A graph is made or changed, not both: use create() or update().');
    }

    final public static function deleteAll(mixed ...$nodes): never
    {
        throw new QueryException('Graphs are deleted one at a time: DraftGraph::delete($graph).');
    }

    final public static function deleteWhere(\Closure $condition): never
    {
        throw new QueryException('Graphs are deleted one at a time: DraftGraph::delete($graph).');
    }
}
