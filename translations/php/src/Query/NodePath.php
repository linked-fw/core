<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Meta\NodeShape;
use Linked\Meta\RootShape;
use Linked\Model\Field;
use Linked\Model\Path;
use Linked\Model\PathField;
use Linked\Model\Selection;
use Linked\Model\Value;
use Linked\Shape;
use Linked\Shapes;

/**
 * One or many nodes in a query. The properties of the shape are the properties of this object.
 *
 * @template TShape of Shape
 */
abstract class NodePath implements Operand, Selectable
{
    use ExplainsMistakes;

    /**
     * The names leave `path` and `shape` to the properties of shapes.
     *
     * @internal
     *
     * @param NodeShape<TShape> $queryShape
     */
    final public function __construct(
        protected readonly Path $queryPath,
        protected readonly NodeShape $queryShape,
    ) {}

    public function __get(string $name): Selectable
    {
        return Members::read($this->queryShape, $this->queryPath, $name);
    }

    public function __isset(string $name): bool
    {
        return $this->queryShape->member($name) !== null;
    }

    /**
     * The same nodes, read as another shape.
     *
     * @template TOther of Shape
     *
     * @param class-string<TOther>|NodeShape<TOther> $shape
     *
     * @return static<TOther>
     */
    public function as(string|NodeShape $shape): static
    {
        return new static($this->queryPath->cast(), Members::beside($this->queryShape, $shape));
    }

    /**
     * The RDF types of the nodes.
     *
     * @return Many<Shape>
     */
    public function type(): Many
    {
        return new Many($this->queryPath->to(RootShape::types()), Shapes::of(Shape::class));
    }

    /**
     * What to select of these nodes, instead of the nodes themselves.
     *
     * @param \Closure(One<TShape>): mixed|FieldSet<TShape> $fields
     *
     * @return SubSelect<TShape>
     */
    public function select(\Closure|FieldSet $fields): SubSelect
    {
        return new SubSelect($this->queryPath, new Selection($this->queryShape, Fields::ofRelated($fields, $this->queryShape, $this->method('select'))));
    }

    /**
     * Every property of these nodes.
     *
     * @return SubSelect<TShape>
     */
    public function selectAll(): SubSelect
    {
        return new SubSelect($this->queryPath, new Selection($this->queryShape, Fields::all($this->queryShape)));
    }

    /**
     * What a component says it needs of a node.
     *
     * @param Select<covariant Shape>|FieldSet<covariant Shape>|class-string<Component> $component
     *
     * @return SubSelect<covariant Shape>
     */
    public function preloadFor(Select|FieldSet|string $component): SubSelect
    {
        if ($this->queryPath->filter !== null) {
            throw new QueryException(\sprintf('%s would forget the where() before it. Select of the filtered nodes instead: ->select(…).', $this->method('preloadFor')));
        }

        return new SubSelect($this->queryPath, Fields::ofComponent($component));
    }

    /**
     * @internal
     *
     * @return NodeShape<TShape>
     */
    public function toShape(): NodeShape
    {
        return $this->queryShape;
    }

    /** @internal */
    public function toValue(): Value
    {
        return $this->queryPath;
    }

    /** @internal */
    public function toField(): Field
    {
        return new PathField($this->queryPath);
    }

    protected function describe(): string
    {
        $property = $this->queryPath->last();

        return $property === null
            ? 'a ' . $this->queryShape->name
            : \sprintf('%s (%s %s)', $property->describe(), $this instanceof Many ? 'many of' : 'one', $this->queryShape->name);
    }

    /** @internal */
    protected function method(string $name): string
    {
        return \sprintf('%s() on %s', $name, $this->describe());
    }
}
