<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Datatype;
use Linked\Node;
use Linked\Shape;

#[LinkedShape(targetClass: 'field:Patterns')]
class Patterns extends Shape
{
    /** @var list<string> */
    #[Property(path: new Node(Field::NS . 'slash'), datatype: Datatype::Any, pattern: '^a/b$')]
    public array $slash;

    /** @var list<string> */
    #[Property(path: new Node(Field::NS . 'slashEscaped'), datatype: Datatype::Any, pattern: '^a\/b$')]
    public array $slashEscaped;

    /** @var list<string> not escaped inside a class, whatever the class holds */
    #[Property(path: new Node(Field::NS . 'slashInClass'), datatype: Datatype::Any, pattern: '[[/\]/]/\[/')]
    public array $slashInClass;

    /** @var list<string> */
    #[Property(path: new Node(Field::NS . 'lineEnds'), datatype: Datatype::Any, pattern: "a\nb\r[\n]\u{2028}\u{2029}\t")]
    public array $lineEnds;

    /** @var list<string> a line end that has a backslash already keeps one */
    #[Property(path: new Node(Field::NS . 'lineEndEscaped'), datatype: Datatype::Any, pattern: "a\\\nb\\\\\n")]
    public array $lineEndEscaped;

    /** @var list<string> */
    #[Property(path: new Node(Field::NS . 'empty'), datatype: Datatype::Any, pattern: '')]
    public array $empty;
}
