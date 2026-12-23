<?php

declare(strict_types=1);

namespace Linked\Meta;

use Linked\Exception\ShapeException;
use Linked\ListOf;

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
        $inherited = $parent->property($property->label);
        $problem = $inherited === null ? self::secondName($property, $parent) : self::widening($inherited, $property);
        if ($problem !== null) {
            throw new ShapeException(\sprintf('%s cannot be declared like this: %s.', $where, $problem));
        }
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
        if ($base->valueShape !== null && $new->valueShape !== null && !is_a($new->valueShape, $base->valueShape, true)) {
            return \sprintf('the values of %s are of shape %s, and %s is not that or a sub-shape of it', $name, $base->valueShape, $new->valueShape);
        }
        if ($base->contains && !$new->contains) {
            return \sprintf('%s owns its values (`contains`), which cannot be dropped', $name);
        }
        if ($base->list === null && $new->list !== null) {
            return \sprintf('%s is not a list and cannot become one', $name);
        }
        if ($base->list !== null && $base->list !== ListOf::Anything && $new->list !== $base->list) {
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
