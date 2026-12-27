<?php

declare(strict_types=1);

namespace Linked\Meta;

use Linked\Exception\ShapeException;
use Linked\Node;
use Linked\Package;
use Linked\ShapeCatalog;

/**
 * Reads shapes from data. It comes from outside the program, so all of it is checked, with the name of what is
 * wrong. Keys that queries have no use for are passed over.
 *
 * @internal
 */
final readonly class WireReader
{
    /** How deep a property path may be nested. */
    private const MAX_DEPTH = 50;

    /** @param array<array-key, mixed> $data */
    private function __construct(private array $data, private string $where) {}

    public static function iriOf(mixed $shape): string
    {
        return \is_array($shape)
            ? (new self($shape, 'A shape'))->iri('id')
            : throw new ShapeException(\sprintf('A shape as data is an object with an `id` and `propertyShapes`, not %s.', get_debug_type($shape)));
    }

    /**
     * The IRI of the shape it extends.
     *
     * @param array<array-key, mixed> $data
     */
    public static function extended(array $data, string $iri): ?string
    {
        return (new self($data, "The shape <$iri>"))->reference('extends');
    }

    /** @param array<array-key, mixed> $data */
    public static function read(array $data, NodeShape $parent, ShapeCatalog $catalog): NodeShape
    {
        $id = self::iriOf($data);
        $shape = new self($data, "The shape <$id>");
        $package = $shape->text('package');
        $properties = array_map(static fn(mixed $property) => self::property($property, $id, $catalog), $shape->items('propertyShapes') ?? []);

        return new NodeShape(
            $id,
            $shape->text('label') ?? $shape->text('name') ?? (string) preg_replace('~^.*[/#:](?=.)~s', '', $id),
            null,
            $package === null ? null : Package::named($package),
            $parent,
            $properties,
            $shape->reference('targetClass') ?? $parent->targetClass,
            $shape->text('description'),
            $shape->flag('dependent') ?? false,
            $shape->flag('sharedTargetClass') ?? false,
            $shape->flag('closed'),
            array_map(static fn(mixed $property) => self::iriIn($property) ?? throw $shape->wrong('ignoredProperties', 'a list of {id}'), $shape->items('ignoredProperties') ?? []),
            $catalog,
        );
    }

    private static function property(mixed $data, string $shape, ShapeCatalog $catalog): PropertyShape
    {
        if (!\is_array($data)) {
            throw new ShapeException(\sprintf('The shape <%s> has a property that is no object.', $shape));
        }
        $property = new self($data, "A property of the shape <$shape>");
        $label = $property->text('label') ?? throw $property->wrong('label', 'a text');
        $property = new self($data, "The property \"$label\" of the shape <$shape>");
        $datatype = $property->reference('datatype');
        $nodeKind = $property->reference('nodeKind');
        $list = $property->flag('list') === true;

        return new PropertyShape(
            $property->has('id') ? $property->iri('id') : "$shape.$label",
            $label,
            $label,
            $property->path('path'),
            $property->text('name'),
            $property->text('description'),
            $property->whole('minCount'),
            $property->whole('maxCount'),
            $datatype,
            $nodeKind === null ? null : NodeKind::tryFrom($nodeKind) ?? throw $property->wrong('nodeKind', 'one of the six of SHACL'),
            $property->reference('valueShape'),
            $property->reference('class'),
            !$list ? null : match ($property->reference('listMemberKind')) {
                NodeKind::Literal->value => ValueKind::Literals,
                NodeKind::Iri->value => ValueKind::Nodes,
                default => ValueKind::Anything,
            },
            $property->flag('contains') ?? false,
            $property->values('in'),
            $property->reference('equalsConstraint'),
            $property->reference('disjoint'),
            $property->reference('lessThan'),
            $property->reference('lessThanOrEquals'),
            $property->value('hasValueConstraint'),
            $property->value('defaultValue'),
            $property->number('minInclusive'),
            $property->number('maxInclusive'),
            $property->number('minExclusive'),
            $property->number('maxExclusive'),
            $property->whole('minLength'),
            $property->whole('maxLength'),
            $property->text('pattern'),
            $property->text('patternFlags'),
            $property->texts('languageIn'),
            $property->flag('uniqueLang'),
            $property->number('order'),
            $property->reference('group'),
            $property->number('displayRank'),
            $property->flag('displayHidden'),
            $property->flag('deactivated'),
            $property->path('sortBy'),
            LiteralType::ofDatatype($datatype) ?? LiteralType::Any,
            catalog: $catalog,
        );
    }

    private function has(string $key): bool
    {
        return isset($this->data[$key]);
    }

    private function iri(string $key): string
    {
        $iri = $this->data[$key] ?? null;

        return \is_string($iri) && Iri::isAbsolute($iri) ? $iri : throw $this->wrong($key, 'an absolute IRI');
    }

    /** An empty text says nothing. */
    private function text(string $key): ?string
    {
        $text = $this->data[$key] ?? '';

        return \is_string($text) ? ($text === '' ? null : $text) : throw $this->wrong($key, 'a text');
    }

    private function flag(string $key): ?bool
    {
        $flag = $this->data[$key] ?? null;

        return $flag === null || \is_bool($flag) ? $flag : throw $this->wrong($key, 'true or false');
    }

    private function number(string $key): int|float|null
    {
        $number = $this->data[$key] ?? null;

        return $number === null || \is_int($number) || \is_float($number) ? $number : throw $this->wrong($key, 'a number');
    }

    private function whole(string $key): ?int
    {
        $number = $this->data[$key] ?? null;
        // JSON of other languages may have 1.0 for 1.
        $whole = \is_float($number) && $number === floor($number) && $number < 1e15 ? (int) $number : $number;

        return $whole === null || \is_int($whole) && $whole >= 0 ? $whole : throw $this->wrong($key, 'a whole number, 0 or more');
    }

    /** The IRI in `{id}`. */
    private function reference(string $key): ?string
    {
        return !$this->has($key) ? null : self::iriIn($this->data[$key]) ?? throw $this->wrong($key, '{id} with an absolute IRI');
    }

    private static function iriIn(mixed $value): ?string
    {
        $iri = \is_array($value) ? $value['id'] ?? null : null;

        return \is_string($iri) && Iri::isAbsolute($iri) ? $iri : null;
    }

    /** @return list<mixed>|null */
    private function items(string $key): ?array
    {
        $items = $this->data[$key] ?? null;

        return $items === null || \is_array($items) && array_is_list($items) ? $items : throw $this->wrong($key, 'a list');
    }

    /** @return list<scalar|Node>|null */
    private function values(string $key): ?array
    {
        $items = $this->items($key);

        return $items === null ? null : array_map(fn(mixed $item) => self::literalOrNode($item) ?? throw $this->wrong($key, 'a list of literals and {id}'), $items);
    }

    /** @return list<string>|null */
    private function texts(string $key): ?array
    {
        $items = $this->items($key);

        return $items === null ? null : array_map(fn(mixed $item) => \is_string($item) ? $item : throw $this->wrong($key, 'a list of texts'), $items);
    }

    private function value(string $key): string|int|float|bool|Node|null
    {
        return !$this->has($key) ? null : self::literalOrNode($this->data[$key]) ?? throw $this->wrong($key, 'a literal or {id}');
    }

    private static function literalOrNode(mixed $value): string|int|float|bool|Node|null
    {
        if (\is_scalar($value)) {
            return $value;
        }
        $iri = self::iriIn($value);

        return $iri === null ? null : new Node($iri);
    }

    /** A reference without an id is what is left of a path that a store could not give. No query needs it. */
    private function path(string $key): ?PropertyPath
    {
        $path = $this->data[$key] ?? null;
        if ($path === null || $path === ['id' => null]) {
            return null;
        }
        try {
            return $this->pathOf($path);
        } catch (ShapeException $error) {
            throw new ShapeException(\sprintf('%s: `%s`: %s', $this->where, $key, $error->getMessage()), previous: $error);
        }
    }

    private function pathOf(mixed $path, int $depth = 0): PropertyPath
    {
        if (\is_string($path)) {
            return PropertyPath::name($path);
        }
        if (!\is_array($path) || \count($path) !== 1 || $depth > self::MAX_DEPTH) {
            throw new ShapeException('it is no property path, or one that is nested too deep.');
        }
        $operator = PathOperator::tryFrom((string) array_key_first($path));
        $operand = reset($path);
        if ($operator === PathOperator::Iri && \is_string($operand)) {
            return PropertyPath::iri($operand);
        }
        $steps = $operator?->takesList() === true ? $operand : [$operand];
        if ($operator === null || $operator === PathOperator::Name || $operator === PathOperator::Iri || !\is_array($steps) || $steps === [] || !array_is_list($steps)) {
            throw new ShapeException('a path is a name, {id}, or one of `seq`, `alt`, `inv`, `zeroOrMore`, `oneOrMore`, `zeroOrOne` and `negatedPropertySet` with its operand.');
        }

        return PropertyPath::of($operator, array_map(fn(mixed $step) => $this->pathOf($step, $depth + 1), $steps));
    }

    private function wrong(string $key, string $expected): ShapeException
    {
        return new ShapeException(\sprintf('%s: `%s` must be %s.', $this->where, $key, $expected));
    }
}
