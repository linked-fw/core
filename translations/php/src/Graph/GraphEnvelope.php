<?php

declare(strict_types=1);

namespace Linked\Graph;

use Linked\Exception\QueryException;
use Linked\Json\JsonObject;
use Linked\Json\JsonWriter;
use Linked\Meta\Iri;
use Linked\Meta\NodeShape;
use Linked\Model\Cleared;
use Linked\Model\ContextId;
use Linked\Model\ListValue;
use Linked\Model\Literal;
use Linked\Model\NodeData;
use Linked\Model\NodeId;
use Linked\Ontology\Graphs;

/**
 * Queries on whole graphs as JSON. They have no version of their own.
 *
 * @internal
 */
final class GraphEnvelope
{
    /** What the store fills in itself. */
    private const AUTOMATIC = ['name', 'contentHash', 'modified'];

    /** @param array<string, mixed> $rest */
    public static function write(string $kind, NodeId|ContextId|null $graph, NodeShape $shape, array $rest): JsonObject
    {
        $name = $graph instanceof NodeId ? $graph->id : throw new QueryException('A graph query needs the name of its graph, as an IRI.');
        if (!Iri::isAbsolute($name)) {
            throw new QueryException(\sprintf('A graph name is an absolute IRI; "%s" is none.', $name));
        }
        if (Graphs::tryFrom($name) !== null) {
            throw new QueryException(\sprintf('<%s> stands for a graph in every store; it can be read, not written.', $name));
        }

        if (($rest['contentHash'] ?? null) === '') {
            unset($rest['contentHash']);
        }

        return JsonObject::ofPresent(['kind' => $kind, 'graph' => $name, 'recordClass' => $shape->targetClass, ...$rest]);
    }

    /** The fields of a record as plain JSON: a node is `{"id"}`, null clears. */
    public static function record(NodeData $data): JsonObject
    {
        $members = [];
        foreach ($data->values as [$property, $value]) {
            if (\in_array($property->label, self::AUTOMATIC, true) || $property->label === 'feedsHierarchy' && $data->shape->class !== OntologyGraph::class) {
                throw new QueryException(\sprintf('%s is filled in by the store; it cannot be given for a %s.', $property->describe(), $data->shape->name));
            }
            $members[$property->label] = self::value($value);
        }

        return new JsonObject($members);
    }

    private static function value(mixed $value): mixed
    {
        return match (true) {
            $value instanceof Literal => $value->value instanceof \DateTimeInterface ? JsonWriter::date($value->value) : $value->value,
            $value instanceof NodeId => new JsonObject(['id' => $value->id]),
            $value instanceof ListValue => array_map(self::value(...), $value->items),
            $value instanceof Cleared => null,
            default => throw new QueryException('The record of a graph takes plain values: literals, nodes and lists of them.'),
        };
    }
}
