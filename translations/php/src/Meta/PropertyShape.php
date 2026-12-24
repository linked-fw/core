<?php

declare(strict_types=1);

namespace Linked\Meta;

use Linked\Node;
use Linked\Shape;
use Linked\Shapes;

/** What a shape says about one property. */
final readonly class PropertyShape
{
    /**
     * @param string                   $id         the IRI: that of the shape that declares it, a dot, the label
     * @param string                   $label      the name on the wire
     * @param string                   $member     the name of the PHP property
     * @param class-string<Shape>|null $valueShape
     * @param list<scalar|Node>|null   $in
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
        public int|float|null $order = null,
        public ?string $group = null,
        public int|float|null $displayRank = null,
        public ?bool $displayHidden = null,
        public ?bool $deactivated = null,
        public ?PropertyPath $sortBy = null,
        /** What kind of literal queries take the value for. */
        public LiteralType $literalType = LiteralType::Any,
        /** Whether the declaration itself says how many values at most, by its type or its options. */
        public bool $statesMaxCount = false,
        /** @var class-string<\BackedEnum>|null the enum its PHP type names */
        public ?string $enum = null,
    ) {}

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

    /** The shape its values are read as; the root shape when it does not say. */
    public function valueNodeShape(): NodeShape
    {
        return Shapes::of($this->valueShape ?? Shape::class);
    }

    /**
     * The shape that the property says its values have: its value shape, or the first one for its class. Null
     * when it names neither, or a class without a shape.
     */
    public function describedShape(): ?NodeShape
    {
        return match (true) {
            $this->valueShape !== null => Shapes::of($this->valueShape),
            $this->class !== null => Shapes::describing(new Node($this->class))[0] ?? null,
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
            'valueShape' => self::reference($this->valueShape === null ? null : Shapes::iriOf($this->valueShape)),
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
