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

        $member = Path::ofMember();
        $met = new Operation('=', [$member, Values::node($node, $method, $this->queryPath->last())]);
        OuterPaths::refuseIn($met, $member, $method);

        return $this->someMeet($met, $method);
    }

    /**
     * Only those that meet a condition, for what is selected, sorted by, or asked with `some`, `every`, `none` and `equals`.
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
        return new NumberExpression(new Count($this->queryPath));
    }

    private function quantifier(string $name, \Closure $condition, bool $negated): QuantifierCondition
    {
        $method = $this->method($name);
        $member = Path::ofMember();
        $met = Callbacks::condition($condition, new One($member, $this->queryShape), $method);
        OuterPaths::refuseIn($met, $member, $method);

        return $this->someMeet($name === 'every' ? Conditions::not($met) : $met, $method, $negated);
    }

    /** A filter right before it is a part of what the nodes have to meet; an earlier one has no place. */
    private function someMeet(\Linked\Model\Condition $condition, string $method, bool $isNegated = false): QuantifierCondition
    {
        $path = $this->queryPath;
        if ($path->filter?->index === \count($path->segments) - 1) {
            $condition = Conditions::and($path->filter->condition, $condition);
            $path = $path->unfiltered();
        }
        Values::usable($path, $method);

        return new QuantifierCondition(new Quantifier($path, $this->queryShape, $condition, $isNegated));
    }
}
