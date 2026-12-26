<?php

declare(strict_types=1);

namespace Linked\Encoding;

use Linked\Json\JsonObject;
use Linked\Json\JsonWriter;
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
use Linked\Shape;
use Linked\TypedLiteral;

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
     * A path as it reads from a place in a query. A cast is only visible where the path takes a property that the
     * shape it has reached does not have, and then under the name of the shape that declares it.
     */
    public static function path(Path $path, Scopes $at): string
    {
        [$labels, $current] = $at->start($path);
        foreach ($path->segments as $segment) {
            if ($segment->matched === null) {
                $current ??= $segment->declaringShape();
                if ($current->property($segment->label)?->id !== $segment->id) {
                    $current = $segment->declaringShape();
                    $labels[] = 'as(' . $current->name . ')';
                }
            }
            $labels[] = $segment->label;
            if ($segment->valueShape !== null) {
                $current = $segment->valueNodeShape();
            }
        }

        return implode('.', $labels);
    }

    public static function value(Value $value, Scopes $at): mixed
    {
        return match (true) {
            $value instanceof Literal => self::literal($value->value),
            $value instanceof NodeId => new JsonObject(['@id' => $value->id]),
            $value instanceof ContextId => JsonObject::ofPresent(['@ctx' => $value->name, '@path' => $value->property === null ? null : self::path(new Path([$value->property]), $at)]),
            $value instanceof Path => new JsonObject(['@path' => self::path($value, $at)]),
            $value instanceof Count => ['count', self::value($value->path, $at)],
            $value instanceof Operation => [$value->name, ...self::values($value->arguments, $at)],
            default => throw new \LogicException('Unknown value ' . $value::class),
        };
    }

    /**
     * @param list<Value> $values
     *
     * @return list<mixed>
     */
    private static function values(array $values, Scopes $at): array
    {
        $result = [];
        foreach ($values as $value) {
            $result[] = self::value($value, $at);
        }

        return $result;
    }

    public static function literal(string|int|float|bool|\DateTimeInterface|TypedLiteral $value): string|int|float|bool|JsonObject
    {
        return match (true) {
            $value instanceof \DateTimeInterface => new JsonObject(['@date' => JsonWriter::date($value)]),
            $value instanceof TypedLiteral => new JsonObject(['@value' => $value->value, '@type' => $value->datatype]),
            default => $value,
        };
    }

    public static function condition(Condition $condition, Scopes $at): mixed
    {
        return match (true) {
            $condition instanceof Operation => self::operation($condition, $at),
            // A boolean property alone: a whole condition only where `not` was taken off it.
            $condition instanceof Value => self::isAlone($condition) ? ['and', self::value($condition, $at)] : self::value($condition, $at),
            $condition instanceof Quantifier => self::quantifier($condition, $at),
            $condition instanceof Chain => self::chain($condition, $at),
            default => throw new \LogicException('Unknown condition ' . $condition::class),
        };
    }

    /** An operation in object form where there is one, else in the array form of a value. */
    private static function operation(Operation $operation, Scopes $at): mixed
    {
        $name = $operation->name;
        $arguments = $operation->arguments;
        $path = ($arguments[0] ?? null) instanceof Path ? self::path($arguments[0], $at) : null;
        $values = static fn(): array => self::values(\array_slice($arguments, 1), $at);
        if (\in_array($name, ['and', 'or', 'not'], true) && array_filter($arguments, self::isAlone(...)) !== []) {
            // A boolean property has no object form, and makes what it is a part of take the other.
            return self::value($operation, $at);
        }

        return match (true) {
            $name === 'and' => self::both(self::condition($arguments[0], $at), self::condition($arguments[1], $at)),
            $name === 'or' => new JsonObject(['or' => [self::condition($arguments[0], $at), self::condition($arguments[1], $at)]]),
            $name === 'not' => new JsonObject(['not' => self::condition($arguments[0], $at)]),
            $path !== null && isset(self::MEMBERSHIPS[$name]) => new JsonObject([$path => new JsonObject([self::MEMBERSHIPS[$name] => $values()])]),
            $path !== null && $name === '=' => new JsonObject([$path => $values()[0]]),
            $path !== null && \in_array($name, self::COMPARISONS, true) => new JsonObject([$path => new JsonObject([$name => $values()[0]])]),
            default => self::value($operation, $at),
        };
    }

    private static function isAlone(Value $value): bool
    {
        return $value instanceof Path || $value instanceof ContextId;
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

    private static function chain(Chain $chain, Scopes $at): mixed
    {
        $result = self::quantifier($chain->first, $at);
        foreach ($chain->links as $link) {
            $result = new JsonObject([$link->operator => [$result, self::condition($link->condition, $at)]]);
        }

        return $result;
    }

    private static function quantifier(Quantifier $quantifier, Scopes $at): JsonObject
    {
        $condition = $quantifier->condition;
        $kind = $quantifier->negated ? 'none' : 'some';
        $negated = Conditions::unwrapNot($condition);
        if ($quantifier->negated && $negated !== null) {
            $kind = 'every';
            $condition = $negated;
        }
        $path = self::path($quantifier->path, $at);
        // What a reader takes them for when the query does not say. Reading a relation that only names a `class`
        // through the root shape is therefore written as a cast to `Shape`.
        if ($quantifier->member->id !== $quantifier->path->last()?->describedShape()?->id) {
            $path .= '.as(' . $quantifier->member->name . ')';
        }

        return new JsonObject([$path . '.' . $kind => self::condition($condition, $at->inside($quantifier->member, $quantifier->scopes))]);
    }
}
