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
use Linked\NodeReference;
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
     * @param NodeReference|ContextNode<covariant Shape>|NodePath<covariant Shape> $node
     */
    public function equals(string|int|float|bool|\DateTimeInterface|\BackedEnum|NodeReference|Operand|null $node): QuantifierCondition
    {
        $method = $this->method('equals');

        $path = $this->usablePath($method);
        $member = Path::ofMember();
        $condition = new Operation('=', [$member, Values::node($node, $method, $this->queryPath->last())]);

        return new QuantifierCondition(new Quantifier($path, $this->queryShape, $condition, outer: OuterPaths::find($condition, $member, $method)));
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

        $member = Path::ofMember();
        $met = Callbacks::condition($condition, new One($member, $this->queryShape), $method);
        OuterPaths::refuseIn($met, $member, $method);

        return new self($this->queryPath->filtered($met), $this->queryShape);
    }

    /** How many there are. */
    public function size(): NumberExpression
    {
        Values::refuseLostFilter($this->queryPath, $this->method('size'));

        return new NumberExpression(new Count($this->queryPath));
    }

    private function quantifier(string $name, \Closure $condition, bool $negated): QuantifierCondition
    {
        $method = $this->method($name);
        $path = $this->usablePath($method);
        $member = Path::ofMember();
        $met = Callbacks::condition($condition, new One($member, $this->queryShape), $method);
        $outer = OuterPaths::find($met, $member, $method);

        return new QuantifierCondition(new Quantifier($path, $this->queryShape, $name === 'every' ? Conditions::not($met) : $met, $negated, $outer));
    }

    private function usablePath(string $method): Path
    {
        $path = Values::usable($this->queryPath, $method);
        \assert($path instanceof Path);

        return $path;
    }
}
