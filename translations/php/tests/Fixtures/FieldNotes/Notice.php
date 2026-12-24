<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Datatype;
use Linked\Node;
use Linked\NodeKind;
use Linked\Shape;

/** Patterns that mean something else outside JavaScript, and properties of which the node kind alone tells what they hold. */
#[LinkedShape(targetClass: 'field:Notice')]
class Notice extends Shape
{
    /** White space as JavaScript has it: the no-break space and U+FEFF too. */
    #[Property(path: new Node(Field::NS . 'blank'), datatype: Datatype::Any, pattern: '^\s$')]
    public ?string $blank;

    /** ASCII digits only. */
    #[Property(path: new Node(Field::NS . 'digits'), datatype: Datatype::Any, pattern: '^\d+$')]
    public ?string $digits;

    /** ASCII letters, digits and `_` only. */
    #[Property(path: new Node(Field::NS . 'word'), datatype: Datatype::Any, pattern: '^\w+$')]
    public ?string $word;

    /** One UTF-16 unit, no line end. */
    #[Property(path: new Node(Field::NS . 'unit'), datatype: Datatype::Any, pattern: '^.$')]
    public ?string $unit;

    /** One code point. */
    #[Property(path: new Node(Field::NS . 'point'), datatype: Datatype::Any, pattern: '^.$', patternFlags: 'u')]
    public ?string $point;

    /** `\d`, `-` and `x`: no range. */
    #[Property(path: new Node(Field::NS . 'dashed'), datatype: Datatype::Any, pattern: '^[\d-x]+$')]
    public ?string $dashed;

    #[Property(path: new Node(Field::NS . 'letter'), datatype: Datatype::Any, pattern: '^[ks]$', patternFlags: 'i')]
    public ?string $letter;

    /** A word character without regard to case: with `u` also the long s and the Kelvin sign. */
    #[Property(path: new Node(Field::NS . 'folded'), datatype: Datatype::Any, pattern: '^\w$', patternFlags: 'iu')]
    public ?string $folded;

    /** Its edge follows the same characters. */
    #[Property(path: new Node(Field::NS . 'edge'), datatype: Datatype::Any, pattern: '\bx', patternFlags: 'iu')]
    public ?string $edge;

    /** Any line, since `m` lets `^` and `$` match at line ends. */
    #[Property(path: new Node(Field::NS . 'line'), datatype: Datatype::Any, pattern: '^ok$', patternFlags: 'm')]
    public ?string $line;

    /** @var list<Entry> a relation to a shape two levels above `PressRelease` */
    #[Property(path: new Node(Field::NS . 'entry'), shape: Entry::class)]
    public array $entries;

    /** @var list<Node|string> one node or literal */
    #[Property(path: new Node(Field::NS . 'about'), nodeKind: NodeKind::IriOrLiteral, maxCount: 1)]
    public array $about;

    /** @var list<string> */
    #[Property(path: new Node(Field::NS . 'remarks'), nodeKind: NodeKind::Literal, datatype: Datatype::Any)]
    public array $remarks;

    /** @var list<string|int> one literal of any datatype */
    #[Property(path: new Node(Field::NS . 'subtitle'), nodeKind: NodeKind::Literal, datatype: Datatype::Any, maxCount: 1)]
    public array $subtitle;
}
