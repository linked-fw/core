<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Model\Conditions;
use Linked\Model\Count;
use Linked\Model\Operation;
use Linked\Model\Path;
use Linked\Model\Quantifier;
use Linked\Node;
use Linked\Shape;

/**
 * The nodes that a relation with many values leads to.
 *
 * @template TShape of Shape
 *
 * @extends NodePath<TShape>
 */
final class Many extends NodePath
{
    /** @param \Closure(One<TShape>): Condition $condition */
    public function some(\Closure $condition): QuantifierCondition
    {
        return $this->quantifier('some', $condition, false);
    }

    /** @param \Closure(One<TShape>): Condition $condition */
    public function every(\Closure $condition): QuantifierCondition
    {
        return $this->quantifier('every', $condition, true);
    }

    /** @param \Closure(One<TShape>): Condition $condition */
    public function none(\Closure $condition): QuantifierCondition
    {
        return $this->quantifier('none', $condition, true);
    }

    /**
     * Whether the node is one of them.
     *
     * @param Node|ContextNode<covariant Shape>|NodePath<covariant Shape> $node
     */
    public function equals(string|int|float|bool|\DateTimeInterface|\BackedEnum|Node|Operand|null $node): QuantifierCondition
    {
        $method = $this->method('equals');

        return new QuantifierCondition(new Quantifier(
            $this->usablePath($method),
            $this->queryShape,
            new Operation('=', [new Path(), Values::node($node, $method, $this->queryPath->last())]),
        ));
    }

    /**
     * Only those that meet a condition; for what is selected or sorted by.
     *
     * @param \Closure(One<TShape>): Condition $condition
     *
     * @return self<TShape>
     */
    public function where(\Closure $condition): self
    {
        $method = $this->method('where');
        if ($this->queryPath->filter !== null) {
            throw new QueryException(\sprintf('%s: a path can be filtered once. Put the other condition inside it, with some().', $method));
        }

        return new self($this->queryPath->filtered(Callbacks::condition($condition, new One(new Path(), $this->queryShape), $method)), $this->queryShape);
    }

    /** How many there are. */
    public function count(): NumberExpression
    {
        Values::refuseLostFilter($this->queryPath, $this->method('count'));

        return new NumberExpression(new Count($this->queryPath));
    }

    private function quantifier(string $name, \Closure $condition, bool $negated): QuantifierCondition
    {
        $method = $this->method($name);
        $path = $this->usablePath($method);
        $met = Callbacks::condition($condition, new One(new Path(), $this->queryShape), $method);

        return new QuantifierCondition(new Quantifier($path, $this->queryShape, $name === 'every' ? Conditions::not($met) : $met, $negated));
    }

    private function usablePath(string $method): Path
    {
        $path = Values::usable($this->queryPath, $method);
        \assert($path instanceof Path);

        return $path;
    }
}
