<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Meta\LiteralType;
use Linked\Meta\PropertyShape;
use Linked\Model\ContextId;
use Linked\Model\Count;
use Linked\Model\Literal;
use Linked\Model\NodeId;
use Linked\Model\Operation;
use Linked\Model\Path;
use Linked\Model\Value;
use Linked\Node;
use Linked\NodeReference;

/**
 * Turns what a developer writes into values of the query model.
 *
 * @internal
 */
final class Values
{
    public static function of(mixed $value, string $method): Value
    {
        return match (true) {
            $value instanceof Operand => self::argument($value->toValue(), $method),
            $value instanceof NodeReference => new NodeId($value->iri()),
            $value instanceof \BackedEnum => new Literal($value->value),
            \is_float($value) && !is_finite($value) => throw new QueryException(\sprintf('%s: %s is no number that can be written.', $method, var_export($value, true))),
            \is_scalar($value), $value instanceof \DateTimeInterface => new Literal($value),
            $value === null => throw new QueryException(\sprintf('%s does not take null. To ask whether there is a value, use isDefined() or isNotDefined().', $method)),
            $value instanceof QuantifierCondition => throw new QueryException(\sprintf(
                '%s does not take a condition on related nodes (some, every, none). Such a one can only be joined to others, with and() and or(), or turned around with not().',
                $method,
            )),
            default => throw new QueryException(\sprintf('%s does not take %s.', $method, get_debug_type($value))),
        };
    }

    /**
     * Refuses a literal where only a node can be meant.
     *
     * @param PropertyShape|null $property what the value is compared with
     */
    public static function node(mixed $value, string $method, ?PropertyShape $property): Value
    {
        if ($property?->mayLeadToLiterals() !== true && (\is_scalar($value) || $value instanceof \DateTimeInterface)) {
            throw new QueryException(\sprintf(
                '%s compares nodes, and %s is none. Write new Node(\'https://…\'), or Node::of(\'ex:name\') for a prefixed name.',
                $method,
                \is_string($value) ? '"' . $value . '"' : get_debug_type($value),
            ));
        }

        return self::of($value, $method);
    }

    /** Refuses what no value of this kind can equal, or be ordered with: a store finds nothing then, and says nothing. */
    public static function refuseOtherKind(LiteralType $type, mixed $value, string $method): void
    {
        $value = $value instanceof \BackedEnum && !$value instanceof NodeReference ? $value->value : $value;
        if ((\is_scalar($value) || $value instanceof \DateTimeInterface) && !$type->has($value)) {
            throw new QueryException(\sprintf('%s takes %s, not %s.', $method, $type->describe(), \is_string($value) ? '"' . $value . '"' : get_debug_type($value)));
        }
    }

    /** Whether a value is computed from how many values a property has. */
    public static function startsFromCount(Value $value): bool
    {
        return $value instanceof Count || $value instanceof Operation && $value->arguments !== [] && self::startsFromCount($value->arguments[0]);
    }

    /** Core loses the count of a value that something else is compared or computed with. */
    private static function argument(Value $value, string $method): Value
    {
        return $value instanceof Count ? throw new QueryException(\sprintf(
            '%s does not take a count. Start from the count instead: $p->%s->size(), then its method.',
            $method,
            $value->path->labels(),
        )) : self::usable($value, $method);
    }

    /**
     * What a computed value is computed or compared with. There core knows no node by its path, and reads the
     * id of a context that has one.
     */
    public static function besideComputed(mixed $value, string $method): Value
    {
        if ($value instanceof NodePath || $value instanceof ContextNodes || $value instanceof ContextNode && $value->toContext()->label !== null) {
            throw new QueryException(\sprintf('%s takes no node of a query as it is. For its IRI, write ->str().', $method));
        }
        self::refuseCast($value, $method);
        $id = $value instanceof ContextNode ? $value->toContext()->id : null;

        return $id === null ? self::of($value, $method) : new NodeId($id);
    }

    /** A property as it is, behind a cast: core does not write that, and in a computed field the cast would be lost. */
    public static function refuseCast(mixed $value, string $method): void
    {
        $path = $value instanceof Operand ? $value->toValue() : null;
        $path = $path instanceof Count ? $path->path : $path;
        if ($path instanceof Path && $path->isCast) {
            throw new QueryException(\sprintf('%s does not take "%s" as it is, because it is read through as(). Start from that property instead, or give a value computed from it, like its ->str().', $method, $path->labels()));
        }
    }

    /** What is joined or chosen by is a condition; a boolean property alone is none to core. */
    public static function refuseBareProperty(mixed $condition, string $method): void
    {
        $value = $condition instanceof Operand ? $condition->toValue() : null;
        if ($value instanceof Path || $value instanceof ContextId) {
            throw new QueryException(\sprintf('%s: "%s" alone is no condition. Write ->equals(true).', $method, $value instanceof Path ? $value->labels() : $value->label));
        }
    }

    /** Core counts all that a path leads to, and shows that in no case but the filter right before the count. */
    public static function refuseLostFilter(Path $path, string $method): void
    {
        if ($path->filter !== null && $path->filter->index < \count($path->segments) - 1) {
            throw new QueryException(\sprintf('%s would forget the where() on the way to it. Count inside a selection of the filtered nodes: ->select(fn ($x) => […->size()]).', $method));
        }
    }

    /** A number of nodes: `limit` and `offset`. */
    public static function amount(int $number, string $method): int
    {
        return $number >= 0 ? $number : throw new QueryException(\sprintf('%s takes a number of 0 or more, not %d.', $method, $number));
    }

    /** A filter inside a path has no place in an expression; writing it without would change the question. */
    public static function usable(Value $value, string $method): Value
    {
        $path = $value instanceof Count ? $value->path : $value;
        if ($path instanceof Path && $path->filter !== null) {
            throw new QueryException(\sprintf(
                '%s cannot work on the filtered path "%s": where() inside a path is for what is selected or sorted by. Use some() with both conditions.',
                $method,
                $path->labels(),
            ));
        }

        return $value;
    }
}
