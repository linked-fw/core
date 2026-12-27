<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Shape;
use Linked\TypedLiteral;

#[LinkedShape(targetClass: 'field:Booking')]
class Booking extends Shape
{
    #[LiteralProperty(path: Field::name, maxCount: 1)]
    public mixed $name;

    #[LiteralProperty(path: Field::during)]
    public ?Span $during;

    /** @var list<Span> */
    #[LiteralProperty(path: Field::break, datatype: Field::span)]
    public array $breaks;

    #[LiteralProperty(path: Field::bookingCode, datatype: Field::code)]
    public ?TypedLiteral $code;
}
