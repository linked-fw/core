<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Shape;

/** Requires a value, but for the time being nothing checks it. */
#[LinkedShape(targetClass: 'field:Dormant')]
class Dormant extends Shape
{
    /** @var list<string> */
    #[LiteralProperty(path: Field::idle, minCount: 1, maxLength: 9, equals: Field::note, hasValue: 'x', deactivated: true)]
    public array $idle;
}
