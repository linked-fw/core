<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Shape;

#[LinkedShape(targetClass: 'https://example.org/Method', package: '@acme/declared')]
final class PropertyOnMethod extends Shape
{
    // @phpstan-ignore attribute.target
    #[Property(path: 'https://example.org/name')]
    public function name(): string
    {
        return '';
    }
}
