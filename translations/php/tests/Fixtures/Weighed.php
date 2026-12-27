<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Shape;

/** With a datatype that Linked does not know. */
#[LinkedShape(targetClass: 'https://example.org/Weighed', package: '@acme/declared')]
final class Weighed extends Shape
{
    #[LiteralProperty(path: 'https://example.org/weight', datatype: 'https://example.org/kilogram')]
    public ?int $weight;
}
