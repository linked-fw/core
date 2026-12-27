<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Ontology\Xsd;
use Linked\Shape;

/** The datatypes that follow from the types of PHP, and those that PHP has no type for. */
#[LinkedShape(targetClass: 'field:NativeTypes')]
final class NativeTypes extends Shape
{
    #[LiteralProperty(path: Field::whole)]
    public ?int $whole;

    /** @var list<int> the type of PHP is `array`, so what it holds is named */
    #[LiteralProperty(path: Field::wholes, datatype: Xsd::integer)]
    public array $wholes;

    #[LiteralProperty(path: Field::binary)]
    public ?float $binary;

    /** PHP has no exact decimal, so it is named. */
    #[LiteralProperty(path: Field::exact, datatype: Xsd::decimal)]
    public ?float $exact;

    #[LiteralProperty(path: Field::flag)]
    public ?bool $flag;

    /** Nor a type for a day alone. */
    #[LiteralProperty(path: Field::day, datatype: Xsd::date)]
    public ?\DateTimeInterface $day;

    #[LiteralProperty(path: Field::moment)]
    public ?\DateTimeInterface $moment;

    #[LiteralProperty(path: Field::text)]
    public ?string $text;

    #[LiteralProperty(path: Field::named, datatype: Xsd::long)]
    public ?int $named;
}
