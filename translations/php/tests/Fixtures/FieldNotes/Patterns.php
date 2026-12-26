<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Shape;

#[LinkedShape(targetClass: 'field:Patterns')]
class Patterns extends Shape
{
    /** @var list<string> */
    #[LiteralProperty(path: Field::slash, pattern: '^a/b$')]
    public array $slash;

    /** @var list<string> */
    #[LiteralProperty(path: Field::slashEscaped, pattern: '^a\/b$')]
    public array $slashEscaped;

    /** @var list<string> not escaped inside a class, whatever the class holds */
    #[LiteralProperty(path: Field::slashInClass, pattern: '[[/\]/]/\[/')]
    public array $slashInClass;

    /** @var list<string> */
    #[LiteralProperty(path: Field::lineEnds, pattern: "a\nb\r[\n]\u{2028}\u{2029}\t")]
    public array $lineEnds;

    /** @var list<string> a line end that has a backslash already keeps one */
    #[LiteralProperty(path: Field::lineEndEscaped, pattern: "a\\\nb\\\\\n")]
    public array $lineEndEscaped;

    /** @var list<string> */
    #[LiteralProperty(path: Field::empty, pattern: '')]
    public array $empty;
}
