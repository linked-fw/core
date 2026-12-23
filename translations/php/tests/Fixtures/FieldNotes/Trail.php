<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Datatype;
use Linked\Node;
use Linked\Shape;

/** Every form a path can have. */
#[LinkedShape(targetClass: 'field:Trail')]
final class Trail extends Shape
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

    /** @var list<Trail> */
    #[Property(path: '^field:next', shape: Trail::class)]
    public array $previous;

    /** @var list<Trail> */
    #[Property(path: 'field:next*', shape: Trail::class)]
    public array $zeroOrMore;

    /** @var list<Trail> */
    #[Property(path: 'field:next+', shape: Trail::class)]
    public array $oneOrMore;

    /** @var list<Trail> */
    #[Property(path: 'field:next?', shape: Trail::class)]
    public array $zeroOrOne;

    /** @var list<string> */
    #[Property(path: '(field:a|^field:b)/<https://example.org/field/c>+', datatype: Datatype::Any)]
    public array $grouped;

    /** @var list<string> */
    #[Property(path: ['alt' => [['inv' => new Node(Field::NS . 'a')], ['zeroOrOne' => ['seq' => [new Node(Field::NS . 'b'), new Node(Field::NS . 'c')]]]]], datatype: Datatype::Any)]
    public array $structured;

    /**
     * One item is the item itself.
     *
     * @var list<string>
     */
    #[Property(path: ['seq' => [new Node(Field::NS . 'single')]], equals: new Node(Field::NS . 'iri'), datatype: Datatype::Any)]
    public array $single;

    /**
     * Owned through a path of more than one step: no single-owner constraint.
     *
     * @var list<Trail>
     */
    #[Property(path: [new Node(Field::NS . 'stage'), new Node(Field::NS . 'stop')], shape: Trail::class, contains: true)]
    public array $stops;
}
