<?php

declare(strict_types=1);

namespace Linked\Meta;

use Linked\Exception\ShapeException;

/**
 * An instance of a sub-shape is an instance of its parent, so a redeclared property may only narrow
 * what the parent allows.
 *
 * @internal
 */
final class Overrides
{
    public static function check(PropertyShape $property, NodeShape $parent, string $where): void
    {
        $problem = self::problem($property, $parent);
        if ($problem !== null) {
            throw new ShapeException(\sprintf('%s cannot be declared like this: %s.', $where, $problem));
        }
    }

    /** What is wrong with a property of a shape with this parent; null when nothing is. */
    public static function problem(PropertyShape $property, NodeShape $parent): ?string
    {
        $inherited = $parent->property($property->label);

        return $inherited === null ? self::secondName($property, $parent) : self::widening($inherited, $property) ?? self::impossible($property, $parent);
    }

    /**
     * A number of values that a shape further up does not allow together with its own. The nearest one may only have
     * inherited the number, so the furthest that states it is named.
     */
    private static function impossible(PropertyShape $property, NodeShape $parent): ?string
    {
        $problem = null;
        foreach ($parent->lineage() as $shape) {
            $above = $shape->ownProperty($property->label);
            if ($above === null || $above->deactivated === true) {
                continue;
            }
            $least = $above->minCount ?? 0;
            $most = $above->maxCount;
            $problem = match (true) {
                $property->maxCount !== null && $property->maxCount < $least => \sprintf(
                    $property->maxCount === 0
                        ? '%s requires it, and no value is allowed here, so no node could be of both shapes. Make it optional there, or do not extend %s'
                        : '%s requires at least %3$d value(s), and at most %4$d can be given here. Lower its `minCount`, or do not extend %2$s',
                    $above->describe(),
                    $shape->name,
                    $least,
                    $property->maxCount,
                ),
                $property->minCount !== null && $most !== null && $property->minCount > $most => \sprintf(
                    $most === 0
                        ? '%s allows no value, and one is required here. Allow it there, or do not extend %s'
                        : '%s has at most %4$d value(s), and at least %3$d are required here. Raise its `maxCount`, or do not extend %2$s',
                    $above->describe(),
                    $shape->name,
                    $property->minCount,
                    $most,
                ),
                default => $problem,
            };
        }

        return $problem;
    }

    private static function secondName(PropertyShape $property, NodeShape $parent): ?string
    {
        foreach ($parent->lineage() as $shape) {
            foreach ($shape->properties as $inherited) {
                if ($property->path !== null && $inherited->path?->equals($property->path) === true) {
                    return \sprintf('%s already has its path, %s; redeclare that one by its own name', $inherited->describe(), $property->path->canonical());
                }
            }
        }

        return null;
    }

    /** Of a shape that is not there yet nothing is said. */
    private static function isOtherShape(PropertyShape $new, PropertyShape $base): bool
    {
        if ($new->catalog === null) {
            return !is_a((string) $new->valueShape, (string) $base->valueShape, true);
        }
        $shape = $new->catalog->tryGet((string) $new->valueShape);

        return $shape !== null && $new->valueShape !== $base->valueShape && !\in_array($base->valueShape, array_column($shape->lineage(), 'id'), true);
    }

    private static function widening(PropertyShape $base, PropertyShape $new): ?string
    {
        $name = $base->describe();
        if ($base->minCount !== null && $new->minCount !== null && $new->minCount < $base->minCount) {
            return \sprintf('%s has at least %d value(s), and `minCount` cannot be lowered to %d', $name, $base->minCount, $new->minCount);
        }
        if ($base->maxCount !== null && $new->maxCount !== null && $new->maxCount > $base->maxCount) {
            return \sprintf('%s has at most %d value(s), and `maxCount` cannot be raised to %d', $name, $base->maxCount, $new->maxCount);
        }
        if ($base->nodeKind !== null && $new->nodeKind !== null && array_udiff($new->nodeKind->atoms(), $base->nodeKind->atoms(), static fn(object $a, object $b) => $a->value <=> $b->value) !== []) {
            return \sprintf('the values of %s are of kind %s, and `nodeKind` cannot be widened to %s', $name, $base->nodeKind->name, $new->nodeKind->name);
        }
        if ($base->datatype !== null && $new->datatype !== null && $base->datatype !== $new->datatype) {
            return \sprintf('%s has datatype %s, which cannot change to %s', $name, $base->datatype, $new->datatype);
        }
        if ($base->valueShape !== null && $new->valueShape !== null && self::isOtherShape($new, $base)) {
            return \sprintf('the values of %s are of shape %s, and %s is not that or a sub-shape of it', $name, $base->valueShape, $new->valueShape);
        }
        if ($base->contains && !$new->contains) {
            return \sprintf('%s owns its values (`contains`), which cannot be dropped', $name);
        }
        if ($base->list === null && $new->list !== null) {
            return \sprintf('%s is not a list and cannot become one', $name);
        }
        if ($base->list !== null && $base->list !== ValueKind::Anything && $new->list !== $base->list) {
            return \sprintf('the members of the list %s cannot change from %s', $name, $base->list->name);
        }
        if ($base->deactivated !== true && $new->deactivated === true) {
            return \sprintf('%s is active on the parent shape and cannot be deactivated here', $name);
        }
        if ($base->path !== null && $new->path !== null && !$base->path->equals($new->path)) {
            return \sprintf('the path of %s cannot change (%s to %s)', $name, $base->path->canonical(), $new->path->canonical());
        }

        return null;
    }
}
