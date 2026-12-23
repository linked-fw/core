<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Dataset;
use Linked\Encoding\SelectEncoder;
use Linked\Exception\QueryException;
use Linked\Json\JsonObject;
use Linked\Model\ComputedField;
use Linked\Model\Conditions;
use Linked\Model\Field;
use Linked\Model\Operation;
use Linked\Model\Path;
use Linked\Model\PathField;
use Linked\Model\SelectQuery;
use Linked\Model\Value;

/** A select with one row for each group; made with {@see Select::groupBy()}. */
final class GroupedSelect extends Query
{
    use ReadsNodes;

    private const AGGREGATES = ['count', 'min', 'max'];

    /**
     * @internal
     *
     * @param list<string> $keys
     */
    public function __construct(SelectQuery $select, array $keys)
    {
        self::check($select, $keys);
        $this->query = clone $select;
        $this->query->groupBy = $keys;
    }

    /**
     * Only the groups that meet a condition on one of the fields; several calls all have to hold.
     *
     * Written with a closure that is given the field, `having('n', fn (NumberExpression $n) => $n->gt(1))`,
     * or as `having('n', '>', 1)`.
     *
     * @param mixed ...$condition a closure, an operator and a value, or a value
     */
    public function having(string $name, mixed ...$condition): self
    {
        $field = self::field($this->query, $name, 'having()');
        $expression = self::expression($field);
        $method = \sprintf('having(\'%s\', …)', $name);
        $condition = array_values($condition);
        $having = \count($condition) === 1 && $condition[0] instanceof \Closure
            ? Callbacks::condition($condition[0], $expression, $method)
            : Comparison::compare($expression, $condition, $method);

        return $this->with(static function (SelectQuery $query) use ($having): void {
            $query->having = Conditions::and($query->having, $having);
        });
    }

    /**
     * Sorts the groups by fields, all in one direction. Replaces an earlier order.
     *
     * @param string|list<string> $names
     */
    public function orderBy(string|array $names, string $direction = 'ASC'): self
    {
        $direction = Direction::of($direction);
        $order = [];
        foreach ((array) $names as $name) {
            self::field($this->query, $name, 'orderBy()');
            $order[] = [$name, $direction];
        }
        if ($order === []) {
            throw new QueryException('orderBy() needs a field to sort by.');
        }

        return $this->with(static function (SelectQuery $query) use ($order): void {
            $query->groupOrderBy = $order;
        });
    }

    public function limit(int $limit): self
    {
        return $this->with(static function (SelectQuery $query) use ($limit): void {
            $query->limit = Values::amount($limit, 'limit()');
        });
    }

    public function offset(int $offset): self
    {
        return $this->with(static function (SelectQuery $query) use ($offset): void {
            $query->offset = Values::amount($offset, 'offset()');
        });
    }

    /** The answer: a list of rows, one for each group. */
    public function exec(?Dataset $dataset = null): mixed
    {
        return $this->send($dataset);
    }

    /** @internal */
    protected function encode(): JsonObject
    {
        return SelectEncoder::select($this->query);
    }

    /** What a condition on a field is about: in a group it has one value, also when nodes have many. */
    private static function expression(Field $field): Operand
    {
        if ($field instanceof ComputedField) {
            return LiteralExpression::typed($field->type, $field->value);
        }
        \assert($field instanceof PathField);
        if ($field->isCount) {
            return new NumberExpression(new Operation('count', [$field->path]));
        }
        $property = $field->path->last();

        return $property === null || $property->isRelation()
            ? new GroupNode($field->path)
            : LiteralExpression::typed($property->literalType, $field->path, isComputed: true);
    }

    /** @param list<string> $keys */
    private static function check(SelectQuery $select, array $keys): void
    {
        if ($keys === []) {
            throw new QueryException('groupBy() needs the name of at least one field.');
        }
        if ($select->isOne) {
            throw new QueryException('groupBy() groups many rows: it cannot follow for() or one().');
        }
        if ($select->orderBy !== null) {
            throw new QueryException('groupBy() cannot follow orderBy(), which sorts single nodes. Sort the groups afterwards: ->groupBy(…)->orderBy(\'n\').');
        }
        if ($select->preloads !== []) {
            throw new QueryException('A select with preload() cannot be grouped: a group has keys and aggregates only.');
        }
        if (Conditions::aggregates($select->where) !== []) {
            throw new QueryException('where() before groupBy() cannot use a count, min or max: it chooses nodes, not groups. Use having() after groupBy().');
        }
        $names = array_map(static fn(Field $field) => $field->name, $select->fields ?? []);
        foreach (\in_array(null, $names, true) ? [] : $keys as $key) {
            self::field($select, $key, 'groupBy()');
        }
        foreach ($select->fields ?? [] as $field) {
            if ($field->name === null) {
                throw new QueryException('groupBy() needs a name for every field: select(fn ($p) => [\'hobby\' => $p->hobby, \'n\' => Expr::count()]).');
            }
            self::checkField($field, $field->name, \in_array($field->name, $keys, true));
        }
    }

    private static function checkField(Field $field, string $name, bool $isKey): void
    {
        $problem = match (true) {
            $field instanceof PathField && $field->selection !== null => 'has a selection of its own; a group has keys and aggregates only',
            $field instanceof PathField && $field->path->filter !== null => 'filters its path; choose the nodes with where() before groupBy()',
            $field instanceof PathField && $field->isCount => $isKey ? 'is a count, and cannot be a key' : null,
            $field instanceof PathField && $field->path->last()?->list !== null => 'is an ordered list, which cannot be grouped by',
            $field instanceof PathField => $isKey ? null : 'is neither a key nor a count, min or max. Name it in groupBy(), or aggregate it',
            $field instanceof ComputedField && $isKey => 'is computed, and cannot be a key: keys are properties',
            $field instanceof ComputedField && !self::isAggregated($field->value) => 'uses a value of single nodes; a group has one value per field, so aggregate every property it reads',
            default => null,
        };
        if ($problem !== null) {
            throw new QueryException(\sprintf('groupBy(): the field "%s" %s.', $name, $problem));
        }
    }

    /** Whether a value has an aggregate, and reads no property outside of one. */
    private static function isAggregated(Value $value): bool
    {
        return Conditions::aggregates($value) !== [] && !self::readsOutsideAggregates($value);
    }

    private static function readsOutsideAggregates(Value $value): bool
    {
        if ($value instanceof Path) {
            return true;
        }
        if (!$value instanceof Operation || \in_array($value->name, self::AGGREGATES, true)) {
            return false;
        }
        foreach ($value->arguments as $argument) {
            if (self::readsOutsideAggregates($argument)) {
                return true;
            }
        }

        return false;
    }

    private static function field(SelectQuery $query, string $name, string $method): Field
    {
        foreach ($query->fields ?? [] as $field) {
            if ($field->name === $name) {
                return $field;
            }
        }

        throw new QueryException(\sprintf(
            '%s: the select has no field "%s". It has: %s.',
            $method,
            $name,
            implode(', ', array_map(static fn(Field $field) => (string) $field->name, $query->fields ?? [])),
        ));
    }
}
