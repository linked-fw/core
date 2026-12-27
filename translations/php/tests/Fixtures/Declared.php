<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures;

use Linked\Attribute\LinkedProperty;
use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Attribute\ObjectProperty;
use Linked\Node;
use Linked\Ontology\Shacl;
use Linked\Ontology\Xsd;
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

    #[LiteralProperty(path: 'ex:string')]
    public string $string;

    #[LiteralProperty(path: 'ex:code', required: false, pattern: '^[a-z]+$', maxLength: 9)]
    public string $code;

    #[LiteralProperty(path: 'ex:integer')]
    public ?int $integer;

    #[LiteralProperty(path: 'ex:decimal', datatype: Xsd::decimal)]
    public ?float $decimal;

    #[LiteralProperty(path: 'ex:double')]
    public ?float $double;

    #[LiteralProperty(path: 'ex:boolean')]
    public ?bool $boolean;

    #[LiteralProperty(path: 'ex:when')]
    public ?\DateTimeInterface $when;

    #[LiteralProperty(path: 'ex:colour')]
    public ?Colour $colour;

    #[ObjectProperty(path: 'ex:self')]
    public ?self $self;

    #[ObjectProperty(path: 'ex:node')]
    public ?Node $node;

    /** @var list<string> */
    #[LiteralProperty(path: 'ex:tags', datatype: Xsd::string, required: true)]
    public array $tags;

    #[LiteralProperty(path: 'ex:renamed', label: 'and-more')]
    public ?string $renamed;

    /** @var list<Node|string> one literal or node */
    #[LinkedProperty(path: 'ex:mixed', nodeKind: Shacl::IRIOrLiteral, maxCount: 1)]
    public array $mixed;

    /** @var list<Node|string> */
    #[LinkedProperty(path: 'ex:mixedMany', nodeKind: Shacl::BlankNodeOrLiteral)]
    public array $mixedMany;
}
