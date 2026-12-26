<?php

declare(strict_types=1);

namespace Linked\Meta;

use Linked\Exception\ShapeException;
use Linked\Node;
use Linked\PackageRegistry;
use Linked\Shape;
use Linked\ShapeCatalog;
use Linked\Shapes;

/** What a shape says about one property. */
final readonly class PropertyShape
{
    /**
     * @param string                          $id         the IRI: that of the shape that declares it, a dot, the label
     * @param string                          $label      the name on the wire
     * @param string                          $member     the name of the PHP property
     * @param class-string<Shape>|string|null $valueShape its class, or its IRI for a property of a catalog
     * @param list<scalar|Node>|null          $in
     * @param list<string>|null               $languageIn
     */
    public function __construct(
        public string $id,
        public string $label,
        public string $member,
        public ?PropertyPath $path = null,
        public ?string $name = null,
        public ?string $description = null,
        public ?int $minCount = null,
        public ?int $maxCount = null,
        public ?string $datatype = null,
        public ?NodeKind $nodeKind = null,
        public ?string $valueShape = null,
        public ?string $class = null,
        public ?ValueKind $list = null,
        public bool $contains = false,
        public ?array $in = null,
        public ?string $equals = null,
        public ?string $disjoint = null,
        public ?string $lessThan = null,
        public ?string $lessThanOrEquals = null,
        public string|int|float|bool|Node|\DateTimeInterface|null $hasValue = null,
        public string|int|float|bool|Node|\DateTimeInterface|null $defaultValue = null,
        public int|float|null $minInclusive = null,
        public int|float|null $maxInclusive = null,
        public int|float|null $minExclusive = null,
        public int|float|null $maxExclusive = null,
        public ?int $minLength = null,
        public ?int $maxLength = null,
        public ?string $pattern = null,
        public ?string $patternFlags = null,
        public ?array $languageIn = null,
        public ?bool $uniqueLang = null,
        public int|float|null $order = null,
        public ?string $group = null,
        public int|float|null $displayRank = null,
        public ?bool $displayHidden = null,
        public ?bool $deactivated = null,
        public ?PropertyPath $sortBy = null,
        /** What kind of literal queries take the value for. */
        public LiteralType $literalType = LiteralType::Any,
        /** @var class-string<\BackedEnum>|null the enum its PHP type names */
        public ?string $enum = null,
        /** Where its shapes are; null for the registered ones. */
        public ?ShapeCatalog $catalog = null,
        /** Of every node of a shape, whatever leads to it: that shape. No shape has such a property; a query does. */
        public ?NodeShape $matched = null,
    ) {}

    /** Every node of a shape, as the step of a path that needs no relation to them. */
    public static function matching(NodeShape $shape): self
    {
        $label = \sprintf('match(%s)', $shape->name);

        return new self(PackageRegistry::core()->shapeIri('Shape') . '.$match/' . $shape->id, $label, $label, nodeKind: NodeKind::Iri, valueShape: $shape->class ?? $shape->id, matched: $shape);
    }

    /** Whether it may have more than one value. */
    public function isMany(): bool
    {
        return $this->maxCount === null || $this->maxCount > 1;
    }

    /** Whether queries follow it to nodes, rather than read literals. */
    public function isRelation(): bool
    {
        return $this->datatype === null
            && ($this->valueShape !== null || $this->nodeKind !== NodeKind::Literal && $this->nodeKind !== NodeKind::BlankNodeOrLiteral);
    }

    /** Whether a relation may lead to literals too. */
    public function mayLeadToLiterals(): bool
    {
        return $this->nodeKind === NodeKind::IriOrLiteral || $this->nodeKind === NodeKind::BlankNodeOrLiteral;
    }

    /** The shape its values are read as; the root shape when it does not say, or its catalog lacks it. */
    public function valueNodeShape(): NodeShape
    {
        return match (true) {
            $this->matched !== null => $this->matched,
            $this->valueShape === null => null,
            $this->catalog !== null => $this->catalog->tryGet($this->valueShape),
            default => $this->namedShape(),
        } ?? Shapes::of(Shape::class);
    }

    /** The shape it names for its values, if it names one. */
    public function namedShape(): ?NodeShape
    {
        return $this->matched ?? ($this->valueShape === null ? null : $this->shape($this->valueShape));
    }

    /** The IRI of the shape it names for its values. */
    public function valueShapeIri(): ?string
    {
        return match (true) {
            $this->matched !== null => $this->matched->id,
            $this->catalog !== null || $this->valueShape === null => $this->valueShape,
            default => Shapes::iriOf(self::classOf($this->valueShape)),
        };
    }

    /**
     * A shape as this property knows it: that of its catalog, or the registered one.
     *
     * @param string|NodeShape $shape a class, or what {@see ShapeCatalog::get()} gives
     */
    public function shape(string|NodeShape $shape): NodeShape
    {
        return match (true) {
            $shape instanceof NodeShape => $shape,
            $this->catalog !== null => $this->catalog->get($shape),
            default => Shapes::of(self::classOf($shape)),
        };
    }

    /** The shape that declares it. */
    public function declaringShape(): NodeShape
    {
        return $this->catalog?->declaring($this) ?? Shapes::byIri(substr($this->id, 0, (int) strrpos($this->id, '.')));
    }

    /** @return class-string<Shape> */
    private static function classOf(string $shape): string
    {
        return is_a($shape, Shape::class, true) ? $shape : throw new ShapeException(\sprintf('%s is no shape class.', $shape));
    }

    /**
     * The shape that the property says its values have: its value shape, or the first one for its class. Null
     * when it names neither, or a class without a shape.
     */
    public function describedShape(): ?NodeShape
    {
        return match (true) {
            $this->valueShape !== null => $this->valueNodeShape(),
            $this->class !== null => ($this->catalog?->describing(new Node($this->class)) ?? Shapes::describing(new Node($this->class)))[0] ?? null,
            default => null,
        };
    }

    /** `Person.name`, for messages. */
    public function describe(): string
    {
        return substr($this->id, (int) strrpos($this->id, '/') + 1);
    }

    /**
     * The metadata as data: IRIs as `{id}`, and only what is set.
     *
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return array_filter([
            'id' => $this->id,
            'label' => $this->label,
            'path' => $this->path?->toValue(),
            'name' => $this->name,
            'description' => $this->description,
            'minCount' => $this->minCount,
            'maxCount' => $this->maxCount,
            'datatype' => self::reference($this->datatype),
            'nodeKind' => self::reference($this->nodeKind?->value),
            'valueShape' => self::reference($this->valueShapeIri()),
            'class' => self::reference($this->class),
            'list' => $this->list === null ? null : true,
            'listMemberKind' => match ($this->list) {
                ValueKind::Literals => self::reference(NodeKind::Literal->value),
                ValueKind::Nodes => self::reference(NodeKind::Iri->value),
                default => null,
            },
            'contains' => $this->contains ?: null,
            'in' => $this->in === null ? null : array_map(self::term(...), $this->in),
            'equalsConstraint' => self::reference($this->equals),
            'disjoint' => self::reference($this->disjoint),
            'lessThan' => self::reference($this->lessThan),
            'lessThanOrEquals' => self::reference($this->lessThanOrEquals),
            'hasValueConstraint' => self::term($this->hasValue),
            'defaultValue' => self::term($this->defaultValue),
            'minInclusive' => $this->minInclusive,
            'maxInclusive' => $this->maxInclusive,
            'minExclusive' => $this->minExclusive,
            'maxExclusive' => $this->maxExclusive,
            'minLength' => $this->minLength,
            'maxLength' => $this->maxLength,
            'pattern' => $this->pattern,
            'patternFlags' => $this->patternFlags,
            'languageIn' => $this->languageIn,
            'uniqueLang' => $this->uniqueLang,
            'order' => $this->order,
            'group' => self::reference($this->group),
            'displayRank' => $this->displayRank,
            'displayHidden' => $this->displayHidden,
            'deactivated' => $this->deactivated,
            'sortBy' => $this->sortBy?->toValue(),
        ], static fn(mixed $value) => $value !== null);
    }

    /** @return array{id: string}|null */
    private static function reference(?string $iri): ?array
    {
        return $iri === null ? null : ['id' => $iri];
    }

    /** @return scalar|\DateTimeInterface|array{id: string}|null */
    private static function term(string|int|float|bool|Node|\DateTimeInterface|null $value): string|int|float|bool|\DateTimeInterface|array|null
    {
        return $value instanceof Node ? ['id' => $value->id] : $value;
    }
}
