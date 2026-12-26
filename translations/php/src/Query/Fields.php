<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Encoding\Scopes;
use Linked\Encoding\SelectionEncoder;
use Linked\Exception\QueryException;
use Linked\Json\JsonObject;
use Linked\Json\JsonWriter;
use Linked\Meta\NodeShape;
use Linked\Meta\PropertyShape;
use Linked\Model\ComputedField;
use Linked\Model\ContextId;
use Linked\Model\Field;
use Linked\Model\Path;
use Linked\Model\PathField;
use Linked\Model\Scope;
use Linked\Model\Selection;
use Linked\Model\Value;
use Linked\Shape;

/**
 * Turns what a developer selects or sorts by into the fields and paths of the query model.
 *
 * @internal
 */
final class Fields
{
    /**
     * @template T of Shape
     *
     * @param NodeShape<T>                                    $shape
     * @param \Closure|FieldSet<covariant Shape>|array<mixed> $given a closure, a field set, or names
     * @param Scope                                           $scope what the closure is given starts there
     *
     * @return Selection<T>
     */
    public static function from(\Closure|FieldSet|array $given, NodeShape $shape, Scope $scope = new Scope()): Selection
    {
        if ($given instanceof \Closure) {
            $given = Callbacks::run($given, new One(new Path(scope: $scope), $shape));
            $fields = self::ofResult($given);
        } else {
            $fields = $given instanceof FieldSet ? $given->fields() : self::ofNames($given, $shape);
        }

        return self::selection($shape, $fields, Scope::union([$scope], ...self::scopesIn($given)));
    }

    /**
     * Fields that are checked to go together in one row.
     *
     * @template T of Shape
     *
     * @param NodeShape<T> $shape
     * @param list<Field>  $fields
     * @param list<Scope>  $scopes
     * @param Scopes|null  $at     where it stands, when that is known
     *
     * @return Selection<T>
     */
    public static function selection(NodeShape $shape, array $fields, array $scopes, ?Scopes $at = null): Selection
    {
        $fields = array_map(static fn(Field $field) => self::placed($field, $scopes), $fields);
        self::refuseSameNames($fields, $at ?? Scopes::loose($shape, $scopes));

        return new Selection($shape, $fields, scopes: $scopes);
    }

    /** @return list<list<Scope>> those of the field sets in what was given */
    private static function scopesIn(mixed $given): array
    {
        return match (true) {
            $given instanceof FieldSet => [$given->selection()->scopes],
            \is_array($given) => array_merge(...array_map(self::scopesIn(...), array_values($given))),
            default => [],
        };
    }

    /**
     * A property of a node around the selection is a computed value there. Only one that is a single literal can be: the
     * wire has no place for others.
     *
     * @param list<Scope> $scopes
     */
    private static function placed(Field $field, array $scopes): Field
    {
        if ($field instanceof PathField && $field->path->shared !== null && ($field->isCount || !$field->path->endsShared())) {
            throw new QueryException(\sprintf(
                'sharedAs(\'%1$s\') names the end of a path, and %2$s "%3$s" goes on from it. Select the path itself: $p->friends->sharedAs(\'%1$s\')->select(fn($f) => $f->name).',
                $field->path->shared->name,
                $field->isCount ? 'the size of' : 'the field',
                $field->path->labels(),
            ));
        }
        if (!$field instanceof PathField || $field->path->scope === null || \in_array($field->path->scope, $scopes, true)) {
            return $field;
        }
        $path = $field->path;
        if ($path->shared !== null) {
            throw new QueryException(\sprintf('sharedAs(\'%s\') has no place on "%s" of the node around the related ones. Give it the name there, beside the related nodes.', $path->shared->name, $path->labels()));
        }
        $last = $path->last();
        if ($last === null || $last->isRelation() || $last->list !== null || $path->isMany() || $path->filter !== null || $field->isCount || $field->selection !== null) {
            throw new QueryException(\sprintf(
                'What is selected of related nodes cannot have %s of the node around them: only a single literal, or what is computed. Select it there, beside the related nodes.',
                $path->segments === [] ? 'the IRI' : ($field->isCount ? 'the count of ' : '') . '"' . $path->labels() . '"',
            ));
        }

        return new ComputedField($path, $last->literalType, $field->name);
    }

    /**
     * Of two fields with one name a row has only one. What core's contract has is let through: a field that is
     * there twice, and the number of values beside the values.
     *
     * @param list<Field> $fields
     */
    private static function refuseSameNames(array $fields, Scopes $at): void
    {
        $known = [];
        foreach ($fields as $field) {
            $name = $field->name ?? ($field instanceof PathField ? $field->path->segments[0]->label ?? null : null);
            if ($name === null) {
                continue;
            }
            $key = substr($name, (int) strrpos('.' . $name, '.'));
            if ($key === 'id' && !($field instanceof PathField && $field->path->segments === [])) {
                throw new QueryException(\sprintf('A field of %s cannot be called "id": each row has the IRI of its node there. Give it another name.', $at->shape->name));
            }
            $other = $known[$name] ??= $field;
            if ($field->name === null && $other->name === null) {
                continue;
            }
            // One with a name of its own is what the next ones have to be compared with.
            $known[$name] = $other->name === null ? $field : $other;
            [$a, $b] = array_map(static fn(Field $one) => self::text($one->named($name), $at), [$other, $field]);
            if ($a !== $b) {
                throw new QueryException(\sprintf('Two fields of this selection of %s are called "%s": %s and %s. A row has room for one; give one of them another name.', $at->shape->name, $name, ...preg_replace('/\^\d+/', '^', [$a, $b])));
            }
        }
    }

    /** A field as JSON, to compare it with others. */
    public static function text(Field $field, Scopes $at): string
    {
        return JsonWriter::write(SelectionEncoder::fields([$field], $at));
    }

    /** @return list<Field> */
    public static function all(NodeShape $shape): array
    {
        return array_map(static fn(PropertyShape $property) => new PathField(new Path([$property])), $shape->allProperties());
    }

    /** @param Select<covariant Shape>|FieldSet<covariant Shape>|string $component */
    public static function ofComponent(Select|FieldSet|string $component): Selection
    {
        if (\is_string($component)) {
            if (!is_a($component, Component::class, true)) {
                throw new QueryException(\sprintf('%s cannot be preloaded: it does not implement %s.', $component, Component::class));
            }
            $component = $component::query();
        }

        return $component->selection()->with(isOfComponent: true);
    }

    /**
     * What a selecting closure returned: one thing, a list of them, or an array of them by name.
     *
     * @return list<Field>
     */
    private static function ofResult(mixed $result): array
    {
        if (!\is_array($result)) {
            return $result instanceof FieldSet ? $result->fields() : [self::one($result)];
        }
        if (array_is_list($result)) {
            // An item may be left out with a condition: `$details ? $p->hobby : null`.
            return array_values(array_map(self::one(...), array_filter($result, static fn(mixed $item) => $item !== null)));
        }
        if (\array_key_exists(0, $result)) {
            throw new QueryException("Some fields of this selection have a name and some have none. Name them all, or none: fn (\$p) => ['name' => \$p->name, 'friends' => \$p->friends->size()].");
        }
        $fields = [];
        if (\array_key_exists('', $result)) {
            throw new QueryException('A field cannot have an empty name: core would leave it out. Name it, or give the fields as a list without names.');
        }
        foreach (JsonObject::inOrder($result) as $name => $item) {
            if ($item !== null) {
                $fields[] = self::one($item)->named((string) $name);
            }
        }

        return $fields;
    }

    private static function one(mixed $item): Field
    {
        return match (true) {
            $item instanceof Selectable => $item->toField(),
            $item instanceof QuantifierCondition => throw new QueryException('A condition on related nodes (some, every, none, or equals on many) cannot be selected; it belongs in where().'),
            $item === null => throw new QueryException('The closure of select() returned nothing. Return what to select: fn ($p) => [$p->name, $p->friends].'),
            \is_string($item) => throw new QueryException(\sprintf('The closure of select() returned the text "%s". Return $p->%1$s.', $item)),
            \is_array($item) => throw new QueryException('A list inside a selection means nothing. To select of related nodes, write $p->friends->select(fn ($f) => […]).'),
            default => throw new QueryException(\sprintf('%s cannot be selected.', get_debug_type($item))),
        };
    }

    /**
     * Names: `['name', 'bestFriend.name', 'friends' => ['name', 'hobby'], 'hobby as mine', $fieldSet]`.
     *
     * @param array<mixed> $names
     *
     * @return list<Field>
     */
    private static function ofNames(array $names, NodeShape $shape): array
    {
        $fields = [];
        foreach ($names as $key => $item) {
            if (\is_int($key)) {
                array_push($fields, ...match (true) {
                    $item instanceof FieldSet => $item->fields(),
                    \is_string($item) => [self::ofName($item, $shape)],
                    \is_array($item) => self::ofNames($item, $shape),
                    $item instanceof \Closure => throw new QueryException('A closure stands alone, not in an array: it can return a list itself.'),
                    default => throw new QueryException(\sprintf('Fields are given as names or field sets; this list has %s.', get_debug_type($item))),
                });
                continue;
            }
            $relation = Members::path($shape, $key);
            $path = $relation->toField();
            if (!$relation instanceof NodePath || !$path instanceof PathField) {
                throw new QueryException(\sprintf('"%s" of %s leads to no nodes, so nothing can be selected of it.', $key, $shape->name));
            }
            foreach (self::ofNames(\is_array($item) ? $item : [$item], $relation->toShape()) as $field) {
                $fields[] = self::below($path->path, $field);
            }
        }

        return $fields;
    }

    /** `'name'`, `'bestFriend.name'`, or `'bestFriend.hobby as hobby'` for {@see NodePath::sharedAs()}. */
    private static function ofName(string $name, NodeShape $shape): Field
    {
        $parts = explode(' as ', $name, 2);
        $found = Members::path($shape, $parts[0]);
        if (!isset($parts[1])) {
            return $found->toField();
        }

        return match (true) {
            $found instanceof NodePath, $found instanceof LiteralExpression, $found instanceof LiteralSet => $found->sharedAs($parts[1])->toField(),
            default => throw new QueryException(\sprintf('"%s" of %s is an ordered list: it has no end to share.', $parts[0], $shape->name)),
        };
    }

    /** A field of related nodes as a longer path; that is all core keeps of it, and a shared name. */
    private static function below(Path $relation, Field $field): Field
    {
        if (!$field instanceof PathField || $field->name !== null || $field->isCount || $field->selection !== null || $field->path->filter !== null || $relation->filter !== null) {
            throw new QueryException(\sprintf(
                'Only properties can be nested under "%s"; names, counts, filters, computed values and selections would be lost. Select them in a closure: $p->%1$s->select(…).',
                $relation->labels(),
            ));
        }

        $path = new Path([...$relation->segments, ...$field->path->segments]);

        return new PathField($field->path->shared === null ? $path : $path->endingAs($field->path->shared->name));
    }

    /**
     * @param mixed $keys what the closure of `orderBy()` returned
     *
     * @return list<Value> paths and computed values
     */
    public static function sortKeys(mixed $keys): array
    {
        return array_map(static function (mixed $key): Value {
            $value = $key instanceof Operand && $key instanceof Selectable ? $key->toValue() : null;

            if ($value instanceof ContextId) {
                throw new QueryException(\sprintf('orderBy(): "%s" of a context is the same for every node. Sort by what is computed with it: $p->name->equals(…).', $value->property->label ?? $value->name));
            }

            return $value ?? throw new QueryException(\sprintf(
                'orderBy() sorts by properties and computed values: fn ($p) => $p->name. It got %s.',
                \is_string($key) ? '"' . $key . '"' : get_debug_type($key),
            ));
        }, \is_array($keys) ? array_values($keys) : [$keys]);
    }
}
