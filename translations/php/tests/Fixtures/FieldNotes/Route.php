<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Attribute\ObjectProperty;
use Linked\Shape;

/** Every way to write a path. */
#[LinkedShape(targetClass: 'field:Route')]
final class Route extends Shape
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

    /** @var list<Route> */
    #[ObjectProperty(path: '^field:next', shape: Route::class)]
    public array $previous;

    /** @var list<Route> */
    #[ObjectProperty(path: 'field:next*', shape: Route::class)]
    public array $zeroOrMore;

    /** @var list<Route> */
    #[ObjectProperty(path: 'field:next+', shape: Route::class)]
    public array $oneOrMore;

    /** @var list<Route> */
    #[ObjectProperty(path: 'field:next?', shape: Route::class)]
    public array $zeroOrOne;

    /** @var list<Route> */
    #[ObjectProperty(path: '!(field:next|^field:next)', shape: Route::class)]
    public array $negated;

    /** @var list<string> */
    #[LiteralProperty(path: '(field:a|^field:b)/<https://example.org/field/c>+')]
    public array $grouped;

    #[LiteralProperty(path: '<urn:field:d>')]
    public ?string $bracketed;

    /** @var list<string> */
    #[LiteralProperty(path: ['alt' => [['inv' => Field::a], ['zeroOrOne' => [Field::b, Field::c]]]])]
    public array $structured;

    /** @var list<string> */
    #[LiteralProperty(path: Field::alias, equals: 'field:iri')]
    public array $aliases;
}
