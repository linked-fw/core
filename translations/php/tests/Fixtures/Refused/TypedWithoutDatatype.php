<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Shape;
use Linked\TypedLiteral;

/** Does not say of what datatype its code is. */
#[LinkedShape(package: '@example/Field_Notes')]
final class TypedWithoutDatatype extends Shape
{
    #[LiteralProperty(path: 'field:x7')]
    public ?TypedLiteral $code;
}
