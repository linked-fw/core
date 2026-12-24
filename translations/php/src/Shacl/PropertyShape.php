<?php

declare(strict_types=1);

namespace Linked\Shacl;

use Linked\Attribute\LinkedProperty;
use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Attribute\ObjectProperty;
use Linked\Node;
use Linked\Ontology\LinkedCore;
use Linked\Ontology\Shacl;
use Linked\Ontology\Xsd;
use Linked\RdfList;
use Linked\Shape;

/** What a stored shape says about one property. */
#[LinkedShape(
    targetClass: Shacl::PropertyShape,
    package: '@_linked/core',
    description: 'Represents a SHACL PropertyShape; specifies rules for one property of a NodeShape (path, datatype, cardinality). (validation rule, property constraint)',
)]
final class PropertyShape extends Shape
{
    #[ObjectProperty(path: Shacl::path, nodeKind: Shacl::BlankNodeOrIRI, maxCount: 1)]
    public mixed $path;

    #[ObjectProperty(path: Shacl::node)]
    public ?NodeShape $valueShape;

    #[ObjectProperty(path: Shacl::nodeKind, shape: Shape::class)]
    public ?Shape $nodeKind;

    #[ObjectProperty(path: Shacl::datatype, shape: Shape::class)]
    public ?Shape $datatype;

    #[LiteralProperty(path: Shacl::maxCount)]
    public ?int $maxCount;

    #[LiteralProperty(path: Shacl::minCount)]
    public ?int $minCount;

    #[LiteralProperty(path: Shacl::name)]
    public ?string $name;

    #[LiteralProperty(path: Shacl::description)]
    public ?string $description;

    #[ObjectProperty(path: Shacl::class_, shape: Shape::class)]
    public ?Shape $class;

    /** @var list<scalar|Node> */
    #[LinkedProperty(path: Shacl::in, list: true)]
    public array $in;

    #[ObjectProperty(path: Shacl::equals, shape: Shape::class)]
    public ?Shape $equalsConstraint;

    #[ObjectProperty(path: Shacl::disjoint, shape: Shape::class)]
    public ?Shape $disjoint;

    #[ObjectProperty(path: Shacl::lessThan, shape: Shape::class)]
    public ?Shape $lessThan;

    #[ObjectProperty(path: Shacl::lessThanOrEquals, shape: Shape::class)]
    public ?Shape $lessThanOrEquals;

    #[LinkedProperty(path: Shacl::hasValue, maxCount: 1)]
    public mixed $hasValue;

    #[LinkedProperty(path: Shacl::defaultValue, maxCount: 1)]
    public mixed $defaultValue;

    #[LiteralProperty(path: Shacl::minInclusive, maxCount: 1)]
    public int|float|null $minInclusive;

    #[LiteralProperty(path: Shacl::maxInclusive, maxCount: 1)]
    public int|float|null $maxInclusive;

    #[LiteralProperty(path: Shacl::minExclusive, maxCount: 1)]
    public int|float|null $minExclusive;

    #[LiteralProperty(path: Shacl::maxExclusive, maxCount: 1)]
    public int|float|null $maxExclusive;

    #[LiteralProperty(path: Shacl::minLength)]
    public ?int $minLength;

    #[LiteralProperty(path: Shacl::maxLength)]
    public ?int $maxLength;

    #[LiteralProperty(path: Shacl::pattern, datatype: Xsd::string)]
    public ?string $pattern;

    #[LiteralProperty(path: Shacl::order)]
    public ?int $order;

    #[ObjectProperty(path: Shacl::group)]
    public ?PropertyGroup $group;

    #[LiteralProperty(path: LinkedCore::displayRank)]
    public ?int $displayRank;

    #[LiteralProperty(path: LinkedCore::displayHidden)]
    public ?bool $displayHidden;

    #[LiteralProperty(path: LinkedCore::contains)]
    public ?bool $contains;

    #[ObjectProperty(path: Shacl::qualifiedValueShape, nodeKind: Shacl::BlankNodeOrIRI)]
    public ?NodeShape $qualifiedValueShape;

    #[LiteralProperty(path: Shacl::qualifiedMaxCount)]
    public ?int $qualifiedMaxCount;

    #[LiteralProperty(path: Shacl::deactivated)]
    public ?bool $deactivated;

    /** @var list<string> */
    #[LiteralProperty(path: Shacl::message)]
    public array $message;

    #[ObjectProperty(path: Shacl::severity, shape: Shape::class)]
    public ?Shape $severity;

    #[LiteralProperty(path: Shacl::flags, datatype: Xsd::string)]
    public ?string $flags;

    #[ObjectProperty(path: Shacl::languageIn, contains: true)]
    public ?RdfList $languageIn;

    #[LiteralProperty(path: Shacl::uniqueLang)]
    public ?bool $uniqueLang;

    #[LiteralProperty(path: Shacl::qualifiedMinCount)]
    public ?int $qualifiedMinCount;

    /** @var list<PropertyShape> */
    #[ObjectProperty(path: Shacl::property, shape: PropertyShape::class, contains: true)]
    public array $properties;
}
