<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Dataset;
use Linked\Encoding\SelectEncoder;
use Linked\Exception\QueryException;
use Linked\Exception\UnresolvedContextException;
use Linked\Json\JsonObject;
use Linked\Meta\NodeShape;
use Linked\Model\Conditions;
use Linked\Model\Path;
use Linked\Model\PathField;
use Linked\Model\Scope;
use Linked\Model\Selection;
use Linked\Model\SelectQuery;
use Linked\Node;
use Linked\NodeReference;
use Linked\QueryFeature;
use Linked\Result\Row;
use Linked\Result\RowReader;
use Linked\Shape;
use Linked\Transaction;

/**
 * A query for nodes of a shape: `Person::select(fn ($p) => [$p->name, $p->friends->name])`.
 *
 * @template TShape of Shape
 *
 * @template-covariant TResult of Row<Shape>|list<Row<Shape>>|null = Row<Shape>|list<Row<Shape>>|null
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
     * @param class-string<T>|NodeShape<T> $shape a shape class, or a shape found with {@see Shapes}; the IRI of one will do as well
     *
     * @return self<T, list<Row<T>>>
     */
    public static function of(string|NodeShape $shape): self
    {
        /** @var self<T, list<Row<T>>> */
        return new self(Members::shape($shape));
    }

    /**
     * What to read of each node. Replaces an earlier selection.
     *
     * The closure gives one thing, a list, or an array whose keys name the results.
     *
     * @param \Closure(One<TShape>): mixed|FieldSet<TShape>|null $fields null is no more than the nodes themselves
     *
     * @return self<TShape, TResult>
     */
    public function select(\Closure|FieldSet|null $fields = null): self
    {
        $selected = $fields === null ? null : Fields::from($fields, $this->shape, $this->query->scopes[0]);

        return $this->with(static function (SelectQuery $query) use ($selected): void {
            $query->fields = $selected?->fields;
            $query->scopes = Scope::union($query->scopes, $selected->scopes ?? []);
        });
    }

    /**
     * Every property of the shape.
     *
     * @return self<TShape, TResult>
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
     * @return self<TShape, TResult>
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
     * Which nodes. Every call adds a condition, and a node has to meet them all.
     *
     * @param \Closure(One<TShape>): Condition $condition
     *
     * @return self<TShape, TResult>
     */
    public function where(\Closure $condition): self
    {
        $where = Callbacks::condition($condition, $this->node(), 'where()');

        return $this->with(static function (SelectQuery $query) use ($where): void {
            $query->where = Conditions::and($query->where, $where);
        });
    }

    /**
     * Leaves nodes out: those of another shape, those that meet a condition, or those that have the
     * given properties. Each call leaves out more.
     *
     * @param class-string<Shape>|NodeShape|\Closure(One<TShape>): mixed $what
     *
     * @return self<TShape, TResult>
     */
    public function minus(string|NodeShape|\Closure $what): self
    {
        $entry = $what instanceof \Closure ? $this->minusEntry(Callbacks::run($what, $this->node())) : Members::beside($this->shape, $what);

        return $this->with(static function (SelectQuery $query) use ($entry): void {
            $query->minus[] = $entry;
        });
    }

    /**
     * Sorts by properties and computed values, all in one direction. Replaces an earlier order.
     *
     * @param \Closure(One<TShape>): mixed $keys
     *
     * @return self<TShape, TResult>
     */
    public function orderBy(\Closure $keys, string $direction = 'ASC'): self
    {
        $direction = Direction::of($direction);
        $values = Fields::sortKeys(Callbacks::run($keys, $this->node()));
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

    /** @return self<TShape, TResult> */
    public function limit(int $limit): self
    {
        return $this->with(static function (SelectQuery $query) use ($limit): void {
            $query->limit = Values::amount($limit, 'limit()');
        });
    }

    /** @return self<TShape, TResult> */
    public function offset(int $offset): self
    {
        return $this->with(static function (SelectQuery $query) use ($offset): void {
            $query->offset = Values::amount($offset, 'offset()');
        });
    }

    /**
     * One node, by its IRI, its prefixed name or a context. The answer is that one, or null.
     *
     * @param NodeReference|ContextNode<covariant Shape>|string|null $node null reads nothing and answers null
     *
     * @return self<TShape, Row<TShape>|null>
     */
    public function for(NodeReference|ContextNode|string|null $node): self
    {
        $subject = $node === null ? null : Ids::of($node);

        // @phpstan-ignore return.type (it is from here on that exec() answers with this)
        return $this->with(static function (SelectQuery $query) use ($subject): void {
            $query->subject = $subject;
            $query->subjects = null;
            $query->isOne = true;
            $query->isForNobody = $subject === null;
        });
    }

    /**
     * Several nodes; without a list, every node of the shape. An empty list is nobody: nothing is sent, and the answer
     * is empty.
     *
     * @param iterable<NodeReference|ContextNode<covariant Shape>|string> $nodes
     *
     * @return self<TShape, list<Row<TShape>>>
     */
    public function forAll(?iterable $nodes = null): self
    {
        if ($nodes === null && \func_num_args() > 0) {
            throw new QueryException('forAll() got null. For every node, call it without an argument; for nobody, give an empty list.');
        }
        $subjects = $nodes === null ? null : Ids::each($nodes, 'forAll()');

        // @phpstan-ignore return.type (it is from here on that exec() answers with this)
        return $this->with(static function (SelectQuery $query) use ($subjects): void {
            $query->subject = null;
            $query->subjects = $subjects;
            $query->isOne = false;
            $query->isForNobody = false;
        });
    }

    /**
     * Only the first node.
     *
     * @return self<TShape, Row<TShape>|null>
     */
    public function one(): self
    {
        // @phpstan-ignore return.type (it is from here on that exec() answers with this)
        return $this->with(static function (SelectQuery $query): void {
            $query->limit = 1;
            $query->isOne = true;
        });
    }

    /** One row for each value of the named fields; the other fields have to be counts, minima or maxima. */
    public function groupBy(string ...$names): GroupedSelect
    {
        return $this->sharingTransaction(new GroupedSelect($this->query, array_values($names)));
    }

    /** The query for how many nodes there are. What is selected, the order and the limit are left out. */
    public function toCount(): CountQuery
    {
        return $this->sharingTransaction(new CountQuery($this->query));
    }

    /** The query for whether there is any node. What is selected, the order and the limit are left out. */
    public function toAsk(): AskQuery
    {
        return $this->sharingTransaction(new AskQuery($this->query));
    }

    /** How many nodes there are. */
    public function count(Dataset|Transaction|null $to = null): int
    {
        return $this->toCount()->exec($to);
    }

    /** Whether there is any. */
    public function exists(Dataset|Transaction|null $to = null): bool
    {
        return $this->toAsk()->exec($to);
    }

    /**
     * The answer: a list of rows, or for one node its row or null. For null, an empty list, or a context without a value,
     * nothing is sent: the answer is null then, or an empty list.
     *
     * @return TResult
     */
    public function exec(Dataset|Transaction|null $to = null): Row|array|null
    {
        // @phpstan-ignore return.type (TResult says which of the three it is)
        return RowReader::select($this->query, match (true) {
            !$this->query->hasNoSubject() => $this->send($to),
            $this->query->isOne => null,
            default => [],
        });
    }

    /**
     * @internal
     *
     * @template T of Shape
     *
     * @param NodeShape<T> $shape
     *
     * @return self<T>
     */
    public static function ofQuery(NodeShape $shape, SelectQuery $query): self
    {
        /** @var self<T, list<Row<T>>> $select */
        $select = new self($shape);
        $select->query = $query;

        return $select;
    }

    /**
     * @internal
     *
     * @return Selection<TShape>
     */
    public function selection(): Selection
    {
        return new Selection($this->shape, $this->query->fields ?? [], scopes: $this->query->scopes);
    }

    public function shape(): NodeShape
    {
        return $this->shape;
    }

    /** @internal */
    public function sendTo(Dataset $dataset): mixed
    {
        try {
            return $dataset->readQuery($this);
        } catch (UnresolvedContextException) {
            // As for a node of a context without a value: there is nothing to ask yet.
            return $this->query->isOne ? null : [];
        }
    }

    /** @return list<QueryFeature|string> */
    protected function needs(): array
    {
        return SelectEncoder::features($this->query);
    }

    /** @internal */
    protected function encode(): JsonObject
    {
        return SelectEncoder::select($this->query);
    }

    /** @return One<TShape> the node that the closures are given */
    private function node(): One
    {
        return new One(new Path(scope: $this->query->scopes[0]), $this->shape);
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
