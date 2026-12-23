<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Datatype;
use Linked\Node;
use Linked\NodeKind;
use Linked\Shape;

enum Colour: string
{
    case Red = 'red';
    case Blue = 'blue';
}

/** One property for each PHP type, to see what is read from it. */
#[LinkedShape(targetClass: 'ex:Declared', package: 'acme/declared')]
class Declared extends Shape
{
    public const PLAIN = 'not a property';

    /** Not a property of the shape: it has no attribute. */
    public ?string $plain;

    #[Property(path: 'ex:string')]
    public string $string;

    #[Property(path: 'ex:code', required: false, pattern: '^[a-z]+$', maxLength: 9)]
    public string $code;

    #[Property(path: 'ex:integer')]
    public ?int $integer;

    #[Property(path: 'ex:decimal', datatype: Datatype::Decimal)]
    public ?float $decimal;

    #[Property(path: 'ex:double')]
    public ?float $double;

    #[Property(path: 'ex:boolean')]
    public ?bool $boolean;

    #[Property(path: 'ex:when')]
    public ?\DateTimeInterface $when;

    #[Property(path: 'ex:colour')]
    public ?Colour $colour;

    #[Property(path: 'ex:self')]
    public ?self $self;

    #[Property(path: 'ex:node')]
    public ?Node $node;

    /** @var list<string> */
    #[Property(path: 'ex:tags', datatype: Datatype::String, required: true)]
    public array $tags;

    #[Property(path: 'ex:renamed', label: 'and-more')]
    public ?string $renamed;

    /** @var list<Node|string> one literal or node */
    #[Property(path: 'ex:mixed', nodeKind: NodeKind::IriOrLiteral, maxCount: 1)]
    public array $mixed;

    /** @var list<Node|string> */
    #[Property(path: 'ex:mixedMany', nodeKind: NodeKind::BlankNodeOrLiteral)]
    public array $mixedMany;
}
