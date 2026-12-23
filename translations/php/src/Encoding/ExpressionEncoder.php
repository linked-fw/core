<?php

declare(strict_types=1);

namespace Linked\Encoding;

use Linked\Json\JsonObject;
use Linked\Json\JsonWriter;
use Linked\Meta\NodeShape;
use Linked\Meta\PropertyShape;
use Linked\Model\Chain;
use Linked\Model\Condition;
use Linked\Model\Conditions;
use Linked\Model\ContextId;
use Linked\Model\Count;
use Linked\Model\Literal;
use Linked\Model\NodeId;
use Linked\Model\Operation;
use Linked\Model\Path;
use Linked\Model\Quantifier;
use Linked\Model\Value;
use Linked\Node;
use Linked\Shape;
use Linked\Shapes;

/**
 * Paths, values and conditions as JSON.
 *
 * @internal
 */
final class ExpressionEncoder
{
    private const COMPARISONS = ['=', '!=', '>', '>=', '<', '<='];
    private const MEMBERSHIPS = ['in' => 'oneOf', 'not-in' => 'notOneOf'];

    /**
     * A path as it reads from a shape. A cast is only visible where the path takes a property that the
     * shape it has reached does not have, and then under the name of the shape that declares it.
     *
     * @param NodeShape|null $from null leaves casts out
     */
    public static function path(Path $path, ?NodeShape $from): string
    {
        $labels = [];
        $current = $from;
        foreach ($path->segments as $segment) {
            if ($current !== null && $current->property($segment->label)?->id !== $segment->id) {
                $current = self::declaringShape($segment);
                $labels[] = 'as(' . $current->name . ')';
            }
            $labels[] = $segment->label;
            if ($current !== null && $segment->valueShape !== null) {
                $current = Shapes::of($segment->valueShape);
            }
        }

        return implode('.', $labels);
    }

    private static function declaringShape(PropertyShape $property): NodeShape
    {
        return Shapes::byIri(substr($property->id, 0, (int) strrpos($property->id, '.')));
    }

    /** @param NodeShape|null $from the shape that paths start at; null leaves casts out of them */
    public static function value(Value $value, ?NodeShape $from): mixed
    {
        return match (true) {
            $value instanceof Literal => self::literal($value->value),
            $value instanceof NodeId => new JsonObject(['@id' => $value->id]),
            $value instanceof ContextId => JsonObject::ofPresent(['@ctx' => $value->name, '@path' => $value->label]),
            $value instanceof Path => new JsonObject(['@path' => self::path($value, $from)]),
            $value instanceof Count => ['count', self::value($value->path, $from)],
            $value instanceof Operation => [$value->name, ...array_map(static fn(Value $argument) => self::value($argument, $from), $value->arguments)],
            default => throw new \LogicException('Unknown value ' . $value::class),
        };
    }

    public static function literal(string|int|float|bool|\DateTimeInterface $value): string|int|float|bool|JsonObject
    {
        return $value instanceof \DateTimeInterface ? new JsonObject(['@date' => JsonWriter::date($value)]) : $value;
    }

    public static function condition(Condition $condition, NodeShape $from): mixed
    {
        return match (true) {
            $condition instanceof Operation => self::operation($condition, $from),
            $condition instanceof Value => self::value($condition, $from),
            $condition instanceof Quantifier => self::quantifier($condition, $from),
            $condition instanceof Chain => self::chain($condition, $from),
            default => throw new \LogicException('Unknown condition ' . $condition::class),
        };
    }

    /** An operation in object form where there is one, else in the array form of a value. */
    private static function operation(Operation $operation, NodeShape $from): mixed
    {
        $name = $operation->name;
        $arguments = $operation->arguments;
        $path = ($arguments[0] ?? null) instanceof Path ? self::path($arguments[0], $from) : null;
        $values = static fn(): array => array_map(static fn(Value $value) => self::value($value, $from), \array_slice($arguments, 1));

        return match (true) {
            $name === 'and' => self::both(self::condition($arguments[0], $from), self::condition($arguments[1], $from)),
            $name === 'or' => new JsonObject(['or' => [self::condition($arguments[0], $from), self::condition($arguments[1], $from)]]),
            $name === 'not' => new JsonObject(['not' => self::condition($arguments[0], $from)]),
            $path !== null && isset(self::MEMBERSHIPS[$name]) => new JsonObject([$path => new JsonObject([self::MEMBERSHIPS[$name] => $values()])]),
            $path !== null && $name === '=' => new JsonObject([$path => $values()[0]]),
            $path !== null && \in_array($name, self::COMPARISONS, true) => new JsonObject([$path => new JsonObject([$name => $values()[0]])]),
            default => self::value($operation, $from),
        };
    }

    /** Two conditions on different paths share one object. */
    private static function both(mixed $a, mixed $b): JsonObject
    {
        $keyA = self::mergeableKey($a);
        $keyB = self::mergeableKey($b);

        return $keyA !== null && $keyB !== null && $keyA !== $keyB && $a instanceof JsonObject && $b instanceof JsonObject
            ? new JsonObject([$keyA => $a->members[$keyA], $keyB => $b->members[$keyB]])
            : new JsonObject(['and' => [$a, $b]]);
    }

    private static function mergeableKey(mixed $condition): ?string
    {
        if (!$condition instanceof JsonObject || \count($condition->members) !== 1) {
            return null;
        }
        $key = (string) array_key_first($condition->members);

        return \in_array($key, ['and', 'or', 'not'], true) ? null : $key;
    }

    private static function chain(Chain $chain, NodeShape $from): mixed
    {
        $result = self::quantifier($chain->first, $from);
        foreach ($chain->links as $link) {
            $result = new JsonObject([$link->operator => [$result, self::condition($link->condition, $from)]]);
        }

        return $result;
    }

    private static function quantifier(Quantifier $quantifier, NodeShape $from): JsonObject
    {
        $condition = $quantifier->condition;
        $kind = $quantifier->negated ? 'none' : 'some';
        $negated = Conditions::unwrapNot($condition);
        if ($quantifier->negated && $negated !== null) {
            $kind = 'every';
            $condition = $negated;
        }
        $path = self::path($quantifier->path, $from);
        if ($quantifier->member->id !== self::expectedMember($quantifier->path)->id) {
            $path .= '.as(' . $quantifier->member->name . ')';
        }

        return new JsonObject([$path . '.' . $kind => self::condition($condition, $quantifier->member)]);
    }

    /**
     * The shape a reader takes the values of a path for when the query does not say. Reading a relation
     * that only names a `class` through the root shape is therefore written as a cast to `Shape`.
     */
    private static function expectedMember(Path $path): NodeShape
    {
        $property = $path->last();

        return match (true) {
            $property?->valueShape !== null => Shapes::of($property->valueShape),
            $property?->class !== null => Shapes::describing(new Node($property->class))[0] ?? Shapes::of(Shape::class),
            default => Shapes::of(Shape::class),
        };
    }
}
