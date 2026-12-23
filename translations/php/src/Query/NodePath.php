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
     * @internal
     *
     * @param NodeShape<TShape> $shape
     */
    final public function __construct(
        protected readonly Path $path,
        protected readonly NodeShape $shape,
    ) {}

    public function __get(string $name): Selectable
    {
        return Members::read($this->shape, $this->path, $name);
    }

    public function __isset(string $name): bool
    {
        return $this->shape->member($name) !== null;
    }

    /**
     * The same nodes, read as another shape.
     *
     * @template TOther of Shape
     *
     * @param class-string<TOther> $shape
     *
     * @return static<TOther>
     */
    public function as(string $shape): static
    {
        return new static($this->path, Shapes::of($shape));
    }

    /**
     * The RDF types of the nodes.
     *
     * @return Many<Shape>
     */
    public function types(): Many
    {
        return new Many($this->path->to(RootShape::types()), Shapes::of(Shape::class));
    }

    /**
     * What to select of these nodes, instead of the nodes themselves.
     *
     * @param \Closure(One<TShape>): mixed|FieldSet<TShape>|array<mixed>|string ...$fields
     *
     * @return SubSelect<TShape>
     */
    public function select(\Closure|FieldSet|array|string ...$fields): SubSelect
    {
        return new SubSelect($this->path, new Selection($this->shape, Fields::from(array_values($fields), $this->shape)));
    }

    /**
     * Every property of these nodes.
     *
     * @return SubSelect<TShape>
     */
    public function selectAll(): SubSelect
    {
        return new SubSelect($this->path, new Selection($this->shape, Fields::all($this->shape)));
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
        if ($this->path->filter !== null) {
            throw new QueryException(\sprintf('%s would forget the where() before it. Select of the filtered nodes instead: ->select(…).', $this->method('preloadFor')));
        }

        return new SubSelect($this->path, Fields::ofComponent($component));
    }

    /**
     * @internal
     *
     * @return NodeShape<TShape>
     */
    public function toShape(): NodeShape
    {
        return $this->shape;
    }

    /** @internal */
    public function toValue(): Value
    {
        return $this->path;
    }

    /** @internal */
    public function toField(): Field
    {
        return new PathField($this->path);
    }

    protected function describe(): string
    {
        $property = $this->path->last();

        return $property === null
            ? 'a ' . $this->shape->name
            : \sprintf('%s (%s %s)', $property->describe(), $this instanceof Many ? 'many of' : 'one', $this->shape->name);
    }

    /** @internal */
    protected function method(string $name): string
    {
        return \sprintf('%s() on %s', $name, $this->describe());
    }
}
