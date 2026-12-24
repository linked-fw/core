<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Meta\LiteralType;
use Linked\Model\ComputedField;
use Linked\Model\ContextId;
use Linked\Model\Field;
use Linked\Model\Value;
use Linked\Node;
use Linked\NodeReference;
use Linked\Shape;

/**
 * A node that a query calls by name; see {@see QueryContext}.
 *
 * @template TShape of Shape
 */
final class ContextNode implements Operand, Selectable
{
    /** @use ComparesTerms<NodeReference|ContextNode<covariant Shape>|NodePath<covariant Shape>> */
    use ComparesTerms;
    /** @use ReadsContext<TShape> */
    use ReadsContext;

    /** @internal */
    public function toContext(): ContextId
    {
        return $this->queryContext;
    }

    /** @internal */
    public function toField(): Field
    {
        return new ComputedField($this->queryContext, LiteralType::Any);
    }

    protected function operand(mixed $value, string $method): Value
    {
        return Values::node($value, $method, null);
    }

    protected function method(string $name): string
    {
        return \sprintf('%s() on %s', $name, $this->describe());
    }
}
