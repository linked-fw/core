<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Shape;

/** Has a path with an open bracket. */
#[LinkedShape(package: '@example/Field_Notes')]
final class UnclosedPath extends Shape
{
    #[LiteralProperty(path: '(field:a/field:b')]
    public ?string $bad;
}
