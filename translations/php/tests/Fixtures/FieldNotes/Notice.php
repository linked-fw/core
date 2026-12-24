<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedProperty;
use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Attribute\ObjectProperty;
use Linked\Node;
use Linked\Ontology\Shacl;
use Linked\Shape;

/** Patterns that mean something else outside JavaScript, and properties of which the node kind alone tells what they hold. */
#[LinkedShape(targetClass: 'field:Notice')]
class Notice extends Shape
{
    /** White space as JavaScript has it: the no-break space and U+FEFF too. */
    #[LiteralProperty(path: Field::blank, pattern: '^\s$')]
    public ?string $blank;

    /** ASCII digits only. */
    #[LiteralProperty(path: Field::digits, pattern: '^\d+$')]
    public ?string $digits;

    /** ASCII letters, digits and `_` only. */
    #[LiteralProperty(path: Field::word, pattern: '^\w+$')]
    public ?string $word;

    /** One UTF-16 unit, no line end. */
    #[LiteralProperty(path: Field::unit, pattern: '^.$')]
    public ?string $unit;

    /** One code point. */
    #[LiteralProperty(path: Field::point, pattern: '^.$', patternFlags: 'u')]
    public ?string $point;

    /** `\d`, `-` and `x`: no range. */
    #[LiteralProperty(path: Field::dashed, pattern: '^[\d-x]+$')]
    public ?string $dashed;

    #[LiteralProperty(path: Field::letter, pattern: '^[ks]$', patternFlags: 'i')]
    public ?string $letter;

    /** A word character without regard to case: with `u` also the long s and the Kelvin sign. */
    #[LiteralProperty(path: Field::folded, pattern: '^\w$', patternFlags: 'iu')]
    public ?string $folded;

    /** Its edge follows the same characters. */
    #[LiteralProperty(path: Field::edge, pattern: '\bx', patternFlags: 'iu')]
    public ?string $edge;

    /** Any line, since `m` lets `^` and `$` match at line ends. */
    #[LiteralProperty(path: Field::line, pattern: '^ok$', patternFlags: 'm')]
    public ?string $line;

    /** @var list<Entry> a relation to a shape two levels above `PressRelease` */
    #[ObjectProperty(path: Field::entry, shape: Entry::class)]
    public array $entries;

    /** @var list<Node|string> one node or literal */
    #[LinkedProperty(path: Field::about, nodeKind: Shacl::IRIOrLiteral, maxCount: 1)]
    public array $about;

    /** @var list<string> */
    #[LiteralProperty(path: Field::remarks)]
    public array $remarks;

    /** @var list<string|int> one literal of any datatype */
    #[LiteralProperty(path: Field::subtitle, maxCount: 1)]
    public array $subtitle;
}
