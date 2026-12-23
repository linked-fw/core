<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Datatype;
use Linked\Node;
use Linked\Shape;

/** Every way to write a path. */
#[LinkedShape(targetClass: 'field:Route')]
final class Route extends Shape
{
    #[Property(path: 'https://example.org/field/iri', datatype: Datatype::Any)]
    public ?string $iri;

    #[Property(path: 'field:prefixed', datatype: Datatype::Any)]
    public ?string $prefixed;

    /** @var list<string> */
    #[Property(path: 'field:a/field:b', datatype: Datatype::Any)]
    public array $sequence;

    /** @var list<string> */
    #[Property(path: [new Node(Field::NS . 'a'), new Node(Field::NS . 'b'), new Node(Field::NS . 'c')], datatype: Datatype::Any)]
    public array $sequenceList;

    /** @var list<string> */
    #[Property(path: 'field:a|field:b/field:c', datatype: Datatype::Any)]
    public array $alternative;

    /** @var list<Route> */
    #[Property(path: '^field:next', shape: Route::class)]
    public array $previous;

    /** @var list<Route> */
    #[Property(path: 'field:next*', shape: Route::class)]
    public array $zeroOrMore;

    /** @var list<Route> */
    #[Property(path: 'field:next+', shape: Route::class)]
    public array $oneOrMore;

    /** @var list<Route> */
    #[Property(path: 'field:next?', shape: Route::class)]
    public array $zeroOrOne;

    /** @var list<Route> */
    #[Property(path: '!(field:next|^field:next)', shape: Route::class)]
    public array $negated;

    /** @var list<string> */
    #[Property(path: '(field:a|^field:b)/<https://example.org/field/c>+', datatype: Datatype::Any)]
    public array $grouped;

    #[Property(path: '<urn:field:d>', datatype: Datatype::Any)]
    public ?string $bracketed;

    /** @var list<string> */
    #[Property(path: ['alt' => [['inv' => new Node(Field::NS . 'a')], ['zeroOrOne' => [new Node(Field::NS . 'b'), new Node(Field::NS . 'c')]]]], datatype: Datatype::Any)]
    public array $structured;

    /** @var list<string> */
    #[Property(path: new Node(Field::NS . 'alias'), datatype: Datatype::Any, equals: 'field:iri')]
    public array $aliases;
}
