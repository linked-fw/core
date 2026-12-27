<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Ontology\Xsd;
use Linked\Shape;
use Linked\TypedLiteral;

/** Takes a number for a literal that PHP has no value for. */
#[LinkedShape(package: '@example/Field_Notes')]
final class TypedInteger extends Shape
{
    #[LiteralProperty(path: 'field:x8', datatype: Xsd::integer)]
    public ?TypedLiteral $code;
}
