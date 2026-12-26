<?php

declare(strict_types=1);

namespace Linked\Encoding;

use Linked\Exception\QueryException;
use Linked\Exception\UnresolvedContextException;
use Linked\Json\JsonObject;
use Linked\Query\QueryContext;

/**
 * Puts the nodes of the contexts into a query that goes to a place with contexts of its own. The result is the
 * JSON of the same query written with those nodes.
 *
 * @internal
 */
final class Contexts
{
    /** The members of a query that name nodes by their IRI alone. */
    private const OF_IRIS = ['subject', 'subjects', 'targetId', 'ids'];

    public static function filled(JsonObject $query): JsonObject
    {
        $members = [];
        foreach ($query->members as $name => $value) {
            $members[$name] = self::in($value, \in_array($name, self::OF_IRIS, true));
        }

        return new JsonObject($members);
    }

    private static function in(mixed $value, bool $isIri = false): mixed
    {
        if (\is_array($value)) {
            return array_map(static fn(mixed $item) => self::in($item, $isIri), $value);
        }
        if (!$value instanceof JsonObject) {
            return $value;
        }
        if (\is_string($value->members['@ctx'] ?? null)) {
            $iri = self::iri($value->members['@ctx'], $value->members['@path'] ?? null);

            return $isIri ? $iri : new JsonObject(['@id' => $iri]);
        }

        return new JsonObject(array_map(self::in(...), $value->members));
    }

    private static function iri(string $context, mixed $property): string
    {
        if (\is_string($property)) {
            throw new QueryException(\sprintf(
                'RemoteDataset: this query reads "%s" of the query context "%s", which the data server cannot do: its contexts are its own. Read the value first and use it in the query.',
                preg_replace('/^as\([^)]*\)\./', '', $property),
                $context,
            ));
        }

        return QueryContext::idOf($context) ?? throw new UnresolvedContextException($context);
    }
}
