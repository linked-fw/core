<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Shape;

#[LinkedShape(targetClass: 'https://example.org/Plain', package: '@acme/declared')]
final class PlainString extends Shape
{
    #[LiteralProperty(path: 'https://example.org/text')]
    public ?string $text;
}
