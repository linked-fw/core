<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Shape;

#[LinkedShape(targetClass: 'https://example.org/Plain', package: '@acme/declared')]
final class PlainString extends Shape
{
    #[Property(path: 'https://example.org/text')]
    public ?string $text;
}
