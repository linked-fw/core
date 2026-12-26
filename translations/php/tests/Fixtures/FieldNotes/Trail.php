<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Attribute\ObjectProperty;
use Linked\Shape;

/** Every form a path can have. */
#[LinkedShape(targetClass: 'field:Trail')]
final class Trail extends Shape
{
    #[LiteralProperty(path: 'https://example.org/field/iri')]
    public ?string $iri;

    #[LiteralProperty(path: 'field:prefixed')]
    public ?string $prefixed;

    /** @var list<string> */
    #[LiteralProperty(path: 'field:a/field:b')]
    public array $sequence;

    /** @var list<string> */
    #[LiteralProperty(path: [Field::a, Field::b, Field::c])]
    public array $sequenceList;

    /** @var list<string> */
    #[LiteralProperty(path: 'field:a|field:b/field:c')]
    public array $alternative;

    /** @var list<Trail> */
    #[ObjectProperty(path: '^field:next', shape: Trail::class)]
    public array $previous;

    /** @var list<Trail> */
    #[ObjectProperty(path: 'field:next*', shape: Trail::class)]
    public array $zeroOrMore;

    /** @var list<Trail> */
    #[ObjectProperty(path: 'field:next+', shape: Trail::class)]
    public array $oneOrMore;

    /** @var list<Trail> */
    #[ObjectProperty(path: 'field:next?', shape: Trail::class)]
    public array $zeroOrOne;

    /** @var list<string> */
    #[LiteralProperty(path: '(field:a|^field:b)/<https://example.org/field/c>+')]
    public array $grouped;

    /** @var list<string> */
    #[LiteralProperty(path: ['alt' => [['inv' => Field::a], ['zeroOrOne' => ['seq' => [Field::b, Field::c]]]]])]
    public array $structured;

    /**
     * One item is the item itself.
     *
     * @var list<string>
     */
    #[LiteralProperty(path: ['seq' => [Field::single]], equals: Field::iri)]
    public array $single;

    /**
     * Owned through a path of more than one step: no single-owner constraint.
     *
     * @var list<Trail>
     */
    #[ObjectProperty(path: [Field::stage, Field::stop], shape: Trail::class, contains: true)]
    public array $stops;
}
