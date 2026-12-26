<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Shape;

/** With a path in a prefix that nobody registered. */
#[LinkedShape(targetClass: 'https://example.org/Unstorable', package: '@acme/declared')]
final class Unstorable extends Shape
{
    #[LiteralProperty(path: 'nowhere:name')]
    public ?string $name;
}
