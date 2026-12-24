<?php

declare(strict_types=1);

namespace Linked\Attribute;

use Linked\Meta\ValueKind;
use Linked\NodeReference;

/**
 * Makes a typed PHP property a property of the shape whose values are literals. What the PHP type says is in
 * {@see PropertyOptions}.
 *
 *     #[LiteralProperty(path: Schema::name, minLength: 1, maxLength: 80)]
 *     public string $name;
 */
#[\Attribute(\Attribute::TARGET_PROPERTY)]
final readonly class LiteralProperty extends PropertyOptions
{
    /**
     * @param string|NodeReference|array<mixed>|null                   $path             the RDF property: a term (`Schema::name`), an IRI, a prefixed name, a SPARQL property path (`^ex:parent/ex:name`), a list of steps, or `['alt' => […]]` and the like
     * @param bool|null                                                $required         there must be a value; short for `minCount: 1`
     * @param string|NodeReference|null                                $datatype         the datatype of the values, when the PHP type does not tell: `Xsd::date`
     * @param string|null                                              $pattern          a regular expression with the meaning it has in JavaScript, which is also what a store checks: no delimiters, nothing escaped for them
     * @param string|null                                              $patternFlags     those of JavaScript, but `v`; a store gets `i`, `m` and `s`
     * @param list<string>|null                                        $languageIn       the languages a text may have, such as `nl` and `en-GB`; for the store, as nothing here has a language
     * @param bool|null                                                $uniqueLang       no two texts have the same language; for the store as well
     * @param list<scalar|NodeReference|\BackedEnum>|null              $in               the values allowed, in order
     * @param bool                                                     $list             the value is one ordered list (`rdf:List`), which this property holds as an array
     * @param string|NodeReference|null                                $equals           the property whose values must be the same
     * @param string|NodeReference|null                                $disjoint         the property that may not share a value
     * @param string|NodeReference|null                                $lessThan         the property whose values must be greater
     * @param string|NodeReference|null                                $lessThanOrEquals the property whose values may not be less
     * @param scalar|NodeReference|\BackedEnum|\DateTimeInterface|null $hasValue         a value there must be
     * @param scalar|NodeReference|\BackedEnum|\DateTimeInterface|null $defaultValue     what holds when there is no value; the store does not fill it in
     * @param string|null                                              $name             the name people read
     * @param string|NodeReference|null                                $group            the `sh:PropertyGroup` it is shown in
     * @param int|float|null                                           $displayRank      how important it is to show; the lowest comes first
     * @param string|NodeReference|array<mixed>|null                   $sortBy           the property of the values they are sorted by
     * @param string|null                                              $label            the name in queries on the wire, when it is not the PHP name
     */
    public function __construct(
        string|NodeReference|array|null $path = null,
        ?bool $required = null,
        ?int $minCount = null,
        ?int $maxCount = null,
        string|NodeReference|null $datatype = null,
        ?int $minLength = null,
        ?int $maxLength = null,
        ?string $pattern = null,
        ?string $patternFlags = null,
        ?array $languageIn = null,
        ?bool $uniqueLang = null,
        int|float|null $minInclusive = null,
        int|float|null $maxInclusive = null,
        int|float|null $minExclusive = null,
        int|float|null $maxExclusive = null,
        ?array $in = null,
        bool $list = false,
        string|NodeReference|null $equals = null,
        string|NodeReference|null $disjoint = null,
        string|NodeReference|null $lessThan = null,
        string|NodeReference|null $lessThanOrEquals = null,
        string|int|float|bool|NodeReference|\BackedEnum|\DateTimeInterface|null $hasValue = null,
        string|int|float|bool|NodeReference|\BackedEnum|\DateTimeInterface|null $defaultValue = null,
        ?string $name = null,
        ?string $description = null,
        int|float|null $order = null,
        string|NodeReference|null $group = null,
        int|float|null $displayRank = null,
        ?bool $displayHidden = null,
        ?bool $deactivated = null,
        string|NodeReference|array|null $sortBy = null,
        ?string $label = null,
    ) {
        parent::__construct(
            ValueKind::Literals,
            path: $path,
            required: $required,
            minCount: $minCount,
            maxCount: $maxCount,
            datatype: $datatype,
            minLength: $minLength,
            maxLength: $maxLength,
            pattern: $pattern,
            patternFlags: $patternFlags,
            languageIn: $languageIn,
            uniqueLang: $uniqueLang,
            minInclusive: $minInclusive,
            maxInclusive: $maxInclusive,
            minExclusive: $minExclusive,
            maxExclusive: $maxExclusive,
            in: $in,
            list: $list,
            equals: $equals,
            disjoint: $disjoint,
            lessThan: $lessThan,
            lessThanOrEquals: $lessThanOrEquals,
            hasValue: $hasValue,
            defaultValue: $defaultValue,
            name: $name,
            description: $description,
            order: $order,
            group: $group,
            displayRank: $displayRank,
            displayHidden: $displayHidden,
            deactivated: $deactivated,
            sortBy: $sortBy,
            label: $label,
        );
    }
}
