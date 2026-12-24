<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Model\Value;
use Linked\Node;
use Linked\NodeReference;
use Linked\Shape;

/**
 * One node in a query: the subject, or what a single-valued relation leads to.
 *
 * @template TShape of Shape
 *
 * @extends NodePath<TShape>
 */
final class One extends NodePath
{
    /** @use ComparesTerms<scalar|\DateTimeInterface|\BackedEnum|NodeReference|ContextNode<covariant Shape>|NodePath<covariant Shape>> */
    use ComparesTerms;

    protected function operand(mixed $value, string $method): Value
    {
        return Values::node($value, $method, $this->queryPath->last());
    }
}
