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
use Linked\Model\Path;
use Linked\Model\Value;
use Linked\Node;
use Linked\NodeReference;
use Linked\Ontology\Xsd;
use Linked\TypedLiteral;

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
            $value instanceof Operand => self::usable($value->toValue(), $method),
            $value instanceof NodeReference => new NodeId($value->iri()),
            $value instanceof \BackedEnum => new Literal($value->value),
            \is_float($value) && !is_finite($value) => throw new QueryException(\sprintf('%s: %s is no number that can be written.', $method, var_export($value, true))),
            \is_scalar($value), $value instanceof \DateTimeInterface, $value instanceof TypedLiteral => new Literal($value),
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
        if ($property?->mayLeadToLiterals() !== true && (\is_scalar($value) || $value instanceof \DateTimeInterface || $value instanceof TypedLiteral)) {
            throw new QueryException(\sprintf(
                '%s compares nodes, and %s is none. Write new Node(\'https://…\'), or Node::of(\'ex:name\') for a prefixed name.',
                $method,
                \is_string($value) ? '"' . $value . '"' : get_debug_type($value),
            ));
        }

        return self::of($value, $method);
    }

    /**
     * Refuses what no value of this kind can equal, or be ordered with: a store finds nothing then, and says nothing. A
     * literal with a datatype of its own may be of the kind: `"5"^^xsd:unsignedByte` is a number.
     */
    public static function refuseOtherKind(LiteralType $type, mixed $value, string $method): void
    {
        $value = $value instanceof \BackedEnum && !$value instanceof NodeReference ? $value->value : $value;
        if ((\is_scalar($value) || $value instanceof \DateTimeInterface) && !$type->has($value)) {
            throw new QueryException(\sprintf('%s takes %s, not %s.', $method, $type->describe(), \is_string($value) ? '"' . $value . '"' : get_debug_type($value)));
        }
    }

    /**
     * A property as it is, where a condition is meant, says whether it is true. So it has to be able to be: alone it is
     * of the datatype `xsd:boolean`; joined to others, or negated, it may be one that states no datatype.
     *
     * @param mixed $condition what the user gave, or what it is in the model
     * @param bool  $isPart    whether it is joined to others, or negated
     */
    public static function refuseNoCondition(mixed $condition, string $method, bool $isPart = false): void
    {
        $value = $condition instanceof Operand ? $condition->toValue() : $condition;
        if (!$value instanceof Path && !$value instanceof ContextId) {
            return;
        }
        $property = $value instanceof Path ? $value->last() : $value->property;
        if ($property === null || $property->datatype !== Xsd::boolean->value && ($property->datatype !== null || $property->isRelation() || !$isPart)) {
            throw new QueryException(\sprintf(
                '%s: "%s" is no condition: %s. Compare it, or ask whether it isDefined().',
                $method,
                $property->label ?? 'a node',
                match (true) {
                    $property === null, $property->isRelation() => 'it leads to nodes',
                    $property->datatype === null => 'its shape does not state that it is an xsd:boolean',
                    default => 'its datatype is ' . $property->datatype,
                },
            ));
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
                '%s cannot work on the filtered path "%s": where() inside a path is for what is selected or sorted by, and goes right before some(), every(), none() or equals(). Put the condition there.',
                $method,
                $path->labels(),
            ));
        }

        return $value;
    }
}
