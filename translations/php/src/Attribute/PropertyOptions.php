<?php

declare(strict_types=1);

namespace Linked\Attribute;

use Linked\Meta\ValueKind;
use Linked\NodeReference;
use Linked\Shape;

/**
 * What every attribute for a property can say. The PHP type says much of it already:
 *
 *  - `int`, `float`, `bool`, `DateTimeInterface`: one literal, of that datatype;
 *  - `string`: one literal. The shape gets no datatype, as in core; `datatype: Xsd::string` gives it one;
 *  - a backed enum: one of its values;
 *  - a shape class: one node of that shape; `Shape` or `Node`: any one node;
 *  - `array`: many values;
 *  - nullable: optional. A type without `?` (and not an array) is required.
 *
 * What the attribute says wins over the type.
 *
 * A property redeclared from a parent shape takes from the parent what is left out of: the path, the label,
 * the cardinality, `nodeKind`, `datatype`, `class`, `shape`, `list`, `contains` and `deactivated`. Everything
 * else holds only where it is written: repeat `pattern`, `minLength`, `maxLength`, `in`, the ranges, `equals`
 * and the like, `name`, `description`, `order` and so on, or this shape is without them.
 *
 * @internal use {@see LiteralProperty}, {@see ObjectProperty} or {@see LinkedProperty}
 */
abstract readonly class PropertyOptions
{
    /**
     * @param string|NodeReference|array<mixed>|null                         $path             the RDF property: a term (`Schema::name`), an IRI, a prefixed name, a SPARQL property path (`^ex:parent/ex:name`), a list of steps, or `['alt' => […]]` and the like
     * @param bool|null                                                      $required         there must be a value; short for `minCount: 1`
     * @param class-string<Shape>|null                                       $shape            the shape of the values, when the PHP type does not tell
     * @param string|NodeReference|null                                      $class            the RDF class of the values
     * @param bool|null                                                      $contains         the values belong to this node, and go with it (a sync adds the rule that they have one owner, if the shape has a `targetClass`)
     * @param string|NodeReference|null                                      $datatype         the datatype of the values, when the PHP type does not tell: `Xsd::date`
     * @param string|null                                                    $pattern          a regular expression with the meaning it has in JavaScript, which is also what a store checks: no delimiters, nothing escaped for them
     * @param string|null                                                    $patternFlags     those of JavaScript, but `v`; a store gets `i`, `m` and `s`
     * @param list<string>|null                                              $languageIn       the languages a text may have, such as `nl` and `en-GB`; for the store, as nothing here has a language
     * @param bool|null                                                      $uniqueLang       no two texts have the same language; for the store as well
     * @param list<scalar|NodeReference|\BackedEnum>|null                    $in               the values allowed, in order
     * @param string|NodeReference|non-empty-list<string|NodeReference>|null $nodeKind         what the values are: `Shacl::IRI`, `Shacl::BlankNode`, `Shacl::Literal`, one of the combined kinds, or a list of two
     * @param bool                                                           $list             the value is one ordered list (`rdf:List`), which this property holds as an array
     * @param string|NodeReference|null                                      $equals           the property whose values must be the same
     * @param string|NodeReference|null                                      $disjoint         the property that may not share a value
     * @param string|NodeReference|null                                      $lessThan         the property whose values must be greater
     * @param string|NodeReference|null                                      $lessThanOrEquals the property whose values may not be less
     * @param scalar|NodeReference|\BackedEnum|\DateTimeInterface|null       $hasValue         a value there must be
     * @param scalar|NodeReference|\BackedEnum|\DateTimeInterface|null       $defaultValue     what holds when there is no value; the store does not fill it in
     * @param string|null                                                    $name             the name people read
     * @param string|NodeReference|null                                      $group            the `sh:PropertyGroup` it is shown in
     * @param int|float|null                                                 $displayRank      how important it is to show; the lowest comes first
     * @param string|NodeReference|array<mixed>|null                         $sortBy           the property of the values they are sorted by
     * @param string|null                                                    $label            the name in queries on the wire, when it is not the PHP name
     */
    protected function __construct(
        public ValueKind $kind,
        public string|NodeReference|array|null $path = null,
        public ?bool $required = null,
        public ?int $minCount = null,
        public ?int $maxCount = null,
        public ?string $shape = null,
        public string|NodeReference|null $class = null,
        public ?bool $contains = null,
        public string|NodeReference|null $datatype = null,
        public ?int $minLength = null,
        public ?int $maxLength = null,
        public ?string $pattern = null,
        public ?string $patternFlags = null,
        public ?array $languageIn = null,
        public ?bool $uniqueLang = null,
        public int|float|null $minInclusive = null,
        public int|float|null $maxInclusive = null,
        public int|float|null $minExclusive = null,
        public int|float|null $maxExclusive = null,
        public ?array $in = null,
        public string|NodeReference|array|null $nodeKind = null,
        public bool $list = false,
        public string|NodeReference|null $equals = null,
        public string|NodeReference|null $disjoint = null,
        public string|NodeReference|null $lessThan = null,
        public string|NodeReference|null $lessThanOrEquals = null,
        public string|int|float|bool|NodeReference|\BackedEnum|\DateTimeInterface|null $hasValue = null,
        public string|int|float|bool|NodeReference|\BackedEnum|\DateTimeInterface|null $defaultValue = null,
        public ?string $name = null,
        public ?string $description = null,
        public int|float|null $order = null,
        public string|NodeReference|null $group = null,
        public int|float|null $displayRank = null,
        public ?bool $displayHidden = null,
        public ?bool $deactivated = null,
        public string|NodeReference|array|null $sortBy = null,
        public ?string $label = null,
    ) {}
}
