<?php

declare(strict_types=1);

namespace Linked\Shacl;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Datatype;
use Linked\ListOf;
use Linked\Node;
use Linked\NodeKind;
use Linked\RdfList;
use Linked\Shape;

/** What a stored shape says about one property. */
#[LinkedShape(
    targetClass: 'http://www.w3.org/ns/shacl#PropertyShape',
    package: '@_linked/core',
    description: 'Represents a SHACL PropertyShape; specifies rules for one property of a NodeShape (path, datatype, cardinality). (validation rule, property constraint)',
)]
final class PropertyShape extends Shape
{
    #[Property(path: new Node('http://www.w3.org/ns/shacl#path'), nodeKind: NodeKind::BlankNodeOrIri, maxCount: 1)]
    public mixed $path;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#node'))]
    public ?NodeShape $valueShape;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#nodeKind'), shape: Shape::class)]
    public ?Shape $nodeKind;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#datatype'), shape: Shape::class)]
    public ?Shape $datatype;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#maxCount'))]
    public ?int $maxCount;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#minCount'))]
    public ?int $minCount;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#name'), datatype: Datatype::Any)]
    public ?string $name;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#description'), datatype: Datatype::Any)]
    public ?string $description;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#class'), shape: Shape::class)]
    public ?Shape $class;

    /** @var list<scalar|Node> */
    #[Property(path: new Node('http://www.w3.org/ns/shacl#in'), list: ListOf::Anything)]
    public array $in;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#equals'), shape: Shape::class)]
    public ?Shape $equalsConstraint;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#disjoint'), shape: Shape::class)]
    public ?Shape $disjoint;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#lessThan'), shape: Shape::class)]
    public ?Shape $lessThan;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#lessThanOrEquals'), shape: Shape::class)]
    public ?Shape $lessThanOrEquals;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#hasValue'), maxCount: 1)]
    public mixed $hasValue;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#defaultValue'), maxCount: 1)]
    public mixed $defaultValue;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#minInclusive'), datatype: Datatype::Any, maxCount: 1)]
    public int|float|null $minInclusive;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#maxInclusive'), datatype: Datatype::Any, maxCount: 1)]
    public int|float|null $maxInclusive;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#minExclusive'), datatype: Datatype::Any, maxCount: 1)]
    public int|float|null $minExclusive;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#maxExclusive'), datatype: Datatype::Any, maxCount: 1)]
    public int|float|null $maxExclusive;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#minLength'))]
    public ?int $minLength;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#maxLength'))]
    public ?int $maxLength;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#pattern'), datatype: Datatype::String)]
    public ?string $pattern;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#order'))]
    public ?int $order;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#group'))]
    public ?PropertyGroup $group;

    #[Property(path: new Node('https://linked.cm/ont/core/displayRank'))]
    public ?int $displayRank;

    #[Property(path: new Node('https://linked.cm/ont/core/displayHidden'))]
    public ?bool $displayHidden;

    #[Property(path: new Node('https://linked.cm/ont/core/contains'))]
    public ?bool $contains;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#qualifiedValueShape'), nodeKind: NodeKind::BlankNodeOrIri)]
    public ?NodeShape $qualifiedValueShape;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#qualifiedMaxCount'))]
    public ?int $qualifiedMaxCount;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#deactivated'))]
    public ?bool $deactivated;

    /** @var list<string> */
    #[Property(path: new Node('http://www.w3.org/ns/shacl#message'), datatype: Datatype::Any)]
    public array $message;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#severity'), shape: Shape::class)]
    public ?Shape $severity;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#flags'), datatype: Datatype::String)]
    public ?string $flags;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#languageIn'), contains: true)]
    public ?RdfList $languageIn;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#uniqueLang'))]
    public ?bool $uniqueLang;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#qualifiedMinCount'))]
    public ?int $qualifiedMinCount;

    /** @var list<PropertyShape> */
    #[Property(path: new Node('http://www.w3.org/ns/shacl#property'), shape: PropertyShape::class, contains: true)]
    public array $properties;
}
