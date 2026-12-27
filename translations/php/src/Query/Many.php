<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Meta\NodeShape;
use Linked\Meta\PropertyShape;
use Linked\Model\Conditions;
use Linked\Model\Count;
use Linked\Model\Operation;
use Linked\Model\Path;
use Linked\Model\Quantifier;
use Linked\Model\Scope;
use Linked\Node;
use Linked\NodeReference;
use Linked\Shape;
use Linked\TypedLiteral;

/**
 * The nodes that a relation with many values leads to.
 *
 * @template TShape of Shape
 *
 * @extends NodePath<TShape>
 */
final class Many extends NodePath
{
    /**
     * Every node of a shape, or those that meet a condition, whether or not a relation leads to them. It stands in the
     * closure of another query. {@see Shape::match()} is the same for a class.
     *
     * @template T of Shape
     *
     * @param class-string<T>|NodeShape<T>     $shape
     * @param \Closure(One<T>): Condition|null $condition
     *
     * @return self<T>
     */
    public static function match(string|NodeShape $shape, ?\Closure $condition = null): self
    {
        $method = \sprintf('%s::match()', $shape instanceof NodeShape ? $shape->name : substr((string) strrchr('\\' . $shape, '\\'), 1));
        $around = Callbacks::around($method);
        if (!$around instanceof One) {
            throw new QueryException($method . ' cannot choose groups: they have no nodes. Choose the nodes with where() before groupBy().');
        }
        $shape = Members::beside($around->queryShape, $shape);
        $nodes = new self(new Path([PropertyShape::matching($shape)], scope: $around->queryPath->scope), $shape);

        return $condition === null ? $nodes : $nodes->where($condition);
    }

    /** @param \Closure(One<TShape>): Condition|null $condition without one, whether there is any */
    public function some(?\Closure $condition = null): QuantifierCondition
    {
        return $this->quantifier('some', $condition, false);
    }

    /** @param \Closure(One<TShape>): Condition $condition */
    public function every(\Closure $condition): QuantifierCondition
    {
        return $this->quantifier('every', $condition, true);
    }

    /** @param \Closure(One<TShape>): Condition|null $condition without one, whether there is no node at all */
    public function none(?\Closure $condition = null): QuantifierCondition
    {
        return $this->quantifier('none', $condition, true);
    }

    /**
     * Whether the node is one of them.
     *
     * @param NodeReference|ContextNode<covariant Shape>|NodePath<covariant Shape> $node
     */
    public function equals(string|int|float|bool|\DateTimeInterface|TypedLiteral|\BackedEnum|NodeReference|Operand|null $node): QuantifierCondition
    {
        $method = $this->method('equals');

        return $this->someMeet(new Operation('=', [new Path(), Values::node($node, $method, $this->queryPath->last())]), new Scope());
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

        $scope = new Scope();
        $met = Callbacks::condition($condition, new One(new Path(scope: $scope), $this->queryShape), $method);

        return new self($this->queryPath->filtered($met, $scope, $this->queryShape), $this->queryShape);
    }

    /** How many there are. */
    public function size(): NumberExpression
    {
        return new NumberExpression(new Count($this->queryPath));
    }

    private function quantifier(string $name, ?\Closure $condition, bool $negated): QuantifierCondition
    {
        $scope = new Scope();
        $member = new Path(scope: $scope);
        $met = $condition === null
            ? new Operation('BOUND', [$member])
            : Callbacks::condition($condition, new One($member, $this->queryShape), $this->method($name));

        return $this->someMeet($name === 'every' ? Conditions::not($met) : $met, $scope, $negated);
    }

    /**
     * A filter right before it is a part of what the nodes have to meet. An earlier one makes two of it: some node that
     * passes the filter has some node that meets the condition.
     */
    private function someMeet(\Linked\Model\Condition $condition, Scope $scope, bool $isNegated = false): QuantifierCondition
    {
        $path = $this->queryPath;
        $filter = $path->filter;
        if ($filter === null) {
            return new QuantifierCondition(new Quantifier($path, $this->queryShape, $condition, [$scope], $isNegated));
        }
        $filtered = new Path(\array_slice($path->segments, 0, $filter->index + 1), scope: $path->scope);
        $rest = \array_slice($path->segments, $filter->index + 1);
        $next = $rest === [] ? $condition : new Quantifier(new Path($rest, scope: $filter->scope), $this->queryShape, $condition, [$scope]);

        return new QuantifierCondition(new Quantifier(
            $filtered,
            $rest === [] ? $this->queryShape : $filter->member ?? $this->queryShape,
            Conditions::and($filter->condition, $next),
            $rest === [] ? [$filter->scope, $scope] : [$filter->scope],
            $isNegated,
        ));
    }
}
