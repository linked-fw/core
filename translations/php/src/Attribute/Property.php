<?php

declare(strict_types=1);

namespace Linked\Attribute;

use Linked\Datatype;
use Linked\ListOf;
use Linked\Node;
use Linked\NodeKind;
use Linked\Shape;

/**
 * Makes a typed PHP property a property of the shape. The PHP type says most of it:
 *
 *  - `int`, `float`, `bool`, `DateTimeInterface`: one literal, of that datatype;
 *  - `string`: one literal. The shape gets no datatype, as in core; `datatype: Datatype::String` gives it one;
 *  - a backed enum: one of its values;
 *  - a shape class: one node of that shape; `Shape` or `Node`: any one node;
 *  - `array`: many values, of the `datatype`, `shape`, `class` or `nodeKind` given here;
 *  - nullable: optional. A type without `?` (and not an array) is required.
 *
 * What is given here wins over the type. IRIs are written in full or as a prefixed name (`ex:name`).
 *
 * A property redeclared from a parent shape takes from the parent what is left out of: the path, the label,
 * the cardinality, `nodeKind`, `datatype`, `class`, `shape`, `list`, `contains` and `deactivated`. Everything
 * else holds only where it is written: repeat `pattern`, `minLength`, `maxLength`, `in`, the ranges, `equals`
 * and the like, `name`, `description`, `order` and so on, or this shape is without them.
 */
#[\Attribute(\Attribute::TARGET_PROPERTY)]
final readonly class Property
{
    /**
     * @param string|Node|array<mixed>|null          $path             the RDF property: an IRI, a prefixed name, a SPARQL property path
     *                                                                 (`^ex:parent/ex:name`), a list of steps, or `['alt' => […]]` and the like
     * @param class-string<Shape>|null               $shape            the shape of the values
     * @param string|Node|null                       $class            the RDF class of the values
     * @param Datatype|string|null                   $datatype         the datatype of the values; `Datatype::Any` for literals of any kind
     * @param NodeKind|non-empty-list<NodeKind>|null $nodeKind
     * @param ListOf|null                            $list             the value is one ordered `rdf:List` of these
     * @param bool|null                              $contains         the values belong to this node, and go with it
     *                                                                 (a sync adds the rule that they have one owner, if the shape has a `targetClass`)
     * @param list<scalar|Node|\BackedEnum>|null     $in               the values allowed, in order
     * @param string|Node|null                       $equals           the property whose values must be the same
     * @param string|Node|null                       $disjoint         the property that may not share a value
     * @param string|Node|null                       $lessThan         the property whose values must be greater
     * @param string|Node|null                       $lessThanOrEquals the property whose values may not be less
     * @param scalar|Node|\DateTimeInterface|null    $hasValue         a value there must be
     * @param scalar|Node|\DateTimeInterface|null    $defaultValue     what holds when there is no value; the store does not fill it in
     * @param string|null                            $pattern          a regular expression with the meaning it has in JavaScript, which is also
     *                                                                 what a store checks: no delimiters, nothing escaped for them
     * @param string|null                            $patternFlags     `i`, `m`, `s` and `u`, as in JavaScript
     * @param string|null                            $name             the name people read
     * @param string|Node|array<mixed>|null          $sortBy           the property of the values they are sorted by
     * @param string|null                            $label            the name in queries on the wire, when it is not the PHP name
     */
    public function __construct(
        public string|Node|array|null $path = null,
        public ?string $shape = null,
        public string|Node|null $class = null,
        public Datatype|string|null $datatype = null,
        public NodeKind|array|null $nodeKind = null,
        public ?ListOf $list = null,
        public ?bool $contains = null,
        public ?bool $required = null,
        public ?int $minCount = null,
        public ?int $maxCount = null,
        public ?array $in = null,
        public string|Node|null $equals = null,
        public string|Node|null $disjoint = null,
        public string|Node|null $lessThan = null,
        public string|Node|null $lessThanOrEquals = null,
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
        public ?string $name = null,
        public ?string $description = null,
        public int|float|null $order = null,
        public string|Node|null $group = null,
        public int|float|null $displayRank = null,
        public ?bool $displayHidden = null,
        public ?bool $deactivated = null,
        public string|Node|array|null $sortBy = null,
        public ?string $label = null,
    ) {}
}
