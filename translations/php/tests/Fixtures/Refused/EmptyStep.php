<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Shape;

/** Has a path with a step that is no IRI. */
#[LinkedShape(package: '@example/Field_Notes')]
final class EmptyStep extends Shape
{
    #[LiteralProperty(path: 'field:a/not an iri')]
    public ?string $bad;
}
