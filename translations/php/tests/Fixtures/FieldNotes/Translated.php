<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Shape;

#[LinkedShape(targetClass: 'field:Translated')]
class Translated extends Shape
{
    /** @var list<string> */
    #[LiteralProperty(path: Field::title, languageIn: ['nl', 'en-GB'], uniqueLang: true)]
    public array $title;

    /**
     * A store gets `i`, `m` and `s`, in this order.
     *
     * @var list<string>
     */
    #[LiteralProperty(path: Field::code, pattern: '^a.b$', patternFlags: 'sgmi')]
    public array $code;
}
