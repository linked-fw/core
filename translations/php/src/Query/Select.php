<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Dataset;
use Linked\Encoding\SelectEncoder;
use Linked\Exception\QueryException;
use Linked\Json\JsonObject;
use Linked\Meta\NodeShape;
use Linked\Model\Conditions;
use Linked\Model\Path;
use Linked\Model\PathField;
use Linked\Model\Selection;
use Linked\Model\SelectQuery;
use Linked\Node;
use Linked\Shape;
use Linked\Shapes;

/**
 * A query for nodes of a shape: `Person::select(fn ($p) => [$p->name, $p->friends->name])`.
 *
 * @template TShape of Shape
 */
final class Select extends Query
{
    use ReadsNodes;

    /** @param NodeShape<TShape> $shape */
    private function __construct(private readonly NodeShape $shape)
    {
        $this->query = new SelectQuery($shape);
    }

    /**
     * A query for a shape that is given by its class or by its IRI, with nothing selected yet.
     *
     * @template T of Shape
     *
     * @param class-string<T>|NodeShape<T> $shape
     *
     * @return self<T>
     */
    public static function of(string|NodeShape $shape): self
    {
        return new self(Members::shape($shape));
    }

    /**
     * What to read of each node. Replaces an earlier selection.
     *
     * A closure gives one thing, a list, or an array whose keys name the results. Without one, give names:
     * `select('name', 'bestFriend.name')`.
     *
     * @param \Closure(One<TShape>): mixed|FieldSet<TShape>|array<mixed>|string ...$fields
     *
     * @return self<TShape>
     */
    public function select(\Closure|FieldSet|array|string ...$fields): self
    {
        $selected = $fields === [] ? null : Fields::from(array_values($fields), $this->shape);

        return $this->with(static function (SelectQuery $query) use ($selected): void {
            $query->fields = $selected;
        });
    }

    /**
     * Every property of the shape.
     *
     * @return self<TShape>
     */
    public function selectAll(): self
    {
        return $this->with(static function (SelectQuery $query): void {
            $query->fields = Fields::all($query->shape);
        });
    }

    /**
     * What a component needs of a relation, besides what is selected.
     *
     * @param Select<covariant Shape>|FieldSet<covariant Shape>|class-string<Component> $component
     *
     * @return self<TShape>
     */
    public function preload(string $relation, self|FieldSet|string $component): self
    {
        $path = new Path([Members::property($this->shape, $relation)]);
        if (!Members::path($this->shape, $relation) instanceof NodePath) {
            throw new QueryException(\sprintf('preload() needs a relation; %s is none.', $path->last()?->describe()));
        }
        $field = new PathField($path, selection: Fields::ofComponent($component));

        return $this->with(static function (SelectQuery $query) use ($field): void {
            $query->preloads[] = $field;
        });
    }

    /**
     * Which nodes. Replaces an earlier condition; {@see andWhere()} adds one.
     *
     * Give a closure, or a name with a value, `where('name', 'Semmy')`, or with an operator between,
     * `where('birthDate', '<', $date)`: `=`, `!=`, `<`, `<=`, `>`, `>=`, `in`, `not in`.
     *
     * @param \Closure(One<TShape>): Condition|string $condition
     *
     * @return self<TShape>
     */
    public function where(\Closure|string $condition, mixed ...$comparison): self
    {
        $where = Comparison::condition($condition, array_values($comparison), $this->shape);

        return $this->with(static function (SelectQuery $query) use ($where): void {
            $query->where = $where;
        });
    }

    /**
     * Nodes that also meet this condition; written like {@see where()}.
     *
     * @param \Closure(One<TShape>): Condition|string $condition
     *
     * @return self<TShape>
     */
    public function andWhere(\Closure|string $condition, mixed ...$comparison): self
    {
        return $this->joinWhere('and', Comparison::condition($condition, array_values($comparison), $this->shape));
    }

    /**
     * Nodes that meet the condition so far, or this one; written like {@see where()}.
     *
     * @param \Closure(One<TShape>): Condition|string $condition
     *
     * @return self<TShape>
     */
    public function orWhere(\Closure|string $condition, mixed ...$comparison): self
    {
        return $this->joinWhere('or', Comparison::condition($condition, array_values($comparison), $this->shape));
    }

    /**
     * Leaves nodes out: those of another shape, those that meet a condition, or those that have the
     * given properties. Each call leaves out more.
     *
     * @param class-string<Shape>|\Closure(One<TShape>): mixed $what
     *
     * @return self<TShape>
     */
    public function minus(string|\Closure $what): self
    {
        $entry = \is_string($what) ? Shapes::of($what) : $this->minusEntry($what(new One(new Path(), $this->shape)));

        return $this->with(static function (SelectQuery $query) use ($entry): void {
            $query->minus[] = $entry;
        });
    }

    /**
     * Sorts by properties and computed values, all in one direction. Replaces an earlier order.
     *
     * @param \Closure(One<TShape>): mixed|string|list<string> $keys
     *
     * @return self<TShape>
     */
    public function orderBy(\Closure|string|array $keys, string $direction = 'ASC'): self
    {
        $direction = Direction::of($direction);
        $values = Fields::sortKeys($keys, $this->shape);
        foreach ($values as $value) {
            if (Conditions::aggregates($value) !== []) {
                throw new QueryException('A select cannot be sorted by a count, min or max. Group it and sort the groups: ->groupBy(\'node\')->orderBy(\'n\', \'DESC\').');
            }
        }

        return $this->with(static function (SelectQuery $query) use ($values, $direction): void {
            $query->orderBy = $values;
            $query->direction = $direction;
        });
    }

    /** @return self<TShape> */
    public function limit(int $limit): self
    {
        return $this->with(static function (SelectQuery $query) use ($limit): void {
            $query->limit = $limit;
        });
    }

    /** @return self<TShape> */
    public function offset(int $offset): self
    {
        return $this->with(static function (SelectQuery $query) use ($offset): void {
            $query->offset = $offset;
        });
    }

    /**
     * One node, by its IRI, its prefixed name or a context. The answer is that one, or null.
     *
     * @param Node|ContextNode<covariant Shape>|string|null $node null reads nothing and answers null
     *
     * @return self<TShape>
     */
    public function for(Node|ContextNode|string|null $node): self
    {
        $subject = $node === null ? null : Ids::of($node);

        return $this->with(static function (SelectQuery $query) use ($subject): void {
            $query->subject = $subject;
            $query->subjects = [];
            $query->isOne = true;
            $query->isForNobody = $query->isForNobody || $subject === null;
        });
    }

    /**
     * Several nodes. None, or an empty list, is every node of the shape.
     *
     * @param iterable<Node|ContextNode<covariant Shape>|string> $nodes
     *
     * @return self<TShape>
     */
    public function forAll(iterable $nodes = []): self
    {
        $subjects = Ids::each($nodes, 'forAll()');

        return $this->with(static function (SelectQuery $query) use ($subjects): void {
            $query->subject = null;
            $query->subjects = $subjects;
            $query->isOne = false;
        });
    }

    /**
     * Only the first node.
     *
     * @return self<TShape>
     */
    public function one(): self
    {
        return $this->with(static function (SelectQuery $query): void {
            $query->limit = 1;
            $query->isOne = true;
        });
    }

    /** One row for each value of the named fields; the other fields have to be counts, minima or maxima. */
    public function groupBy(string ...$names): GroupedSelect
    {
        $grouped = new GroupedSelect($this->query, array_values($names));
        $this->inSameTransaction($grouped);

        return $grouped;
    }

    /** The query for how many nodes there are. What is selected, the order and the limit are left out. */
    public function toCount(): CountQuery
    {
        $count = new CountQuery($this->query);
        $this->inSameTransaction($count);

        return $count;
    }

    /** The query for whether there is any node. What is selected, the order and the limit are left out. */
    public function toAsk(): AskQuery
    {
        $ask = new AskQuery($this->query);
        $this->inSameTransaction($ask);

        return $ask;
    }

    /** How many nodes there are. */
    public function count(?Dataset $dataset = null): int
    {
        return $this->toCount()->exec($dataset);
    }

    /** Whether there is any. */
    public function exists(?Dataset $dataset = null): bool
    {
        return $this->toAsk()->exec($dataset);
    }

    /** The answer: a list of rows, or for one node its row or null. For null, or a context without a value, nothing is sent. */
    public function exec(?Dataset $dataset = null): mixed
    {
        return $this->query->hasNoSubject() ? null : $this->send($dataset);
    }

    /**
     * @internal
     *
     * @return Selection<TShape>
     */
    public function selection(): Selection
    {
        return new Selection($this->shape, $this->query->fields ?? []);
    }

    /** @internal */
    protected function encode(): JsonObject
    {
        return SelectEncoder::select($this->query);
    }

    /**
     * @param 'and'|'or' $operator
     *
     * @return self<TShape>
     */
    private function joinWhere(string $operator, \Linked\Model\Condition $condition): self
    {
        return $this->with(static function (SelectQuery $query) use ($operator, $condition): void {
            $query->where = $query->where === null ? $condition : Conditions::join($operator, $query->where, $condition);
        });
    }

    /** @return \Linked\Model\Condition|list<Path> */
    private function minusEntry(mixed $result): \Linked\Model\Condition|array
    {
        $isCondition = $result instanceof Condition && !$result->toCondition() instanceof Path;
        if ($isCondition) {
            return Callbacks::toCondition($result, 'minus()');
        }

        return array_map(static function (mixed $item): Path {
            $value = $item instanceof Operand ? Values::usable($item->toValue(), 'minus()') : null;

            return $value instanceof Path ? $value : throw new QueryException(\sprintf(
                'minus() takes a shape, a condition, or properties: fn ($p) => [$p->hobby, $p->bestFriend->name]. It got %s.',
                get_debug_type($item),
            ));
        }, \is_array($result) ? array_values($result) : [$result]);
    }
}
