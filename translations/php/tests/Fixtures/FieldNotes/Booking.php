<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Shape;

#[LinkedShape(targetClass: 'field:Booking')]
class Booking extends Shape
{
    #[LiteralProperty(path: Field::name, maxCount: 1)]
    public mixed $name;

    #[LiteralProperty(path: Field::during, datatype: Field::span, maxCount: 1)]
    public mixed $during;

    /** @var list<mixed> */
    #[LiteralProperty(path: Field::break, datatype: Field::span)]
    public array $breaks;

    #[LiteralProperty(path: Field::bookingCode, datatype: Field::code, maxCount: 1)]
    public mixed $code;
}
