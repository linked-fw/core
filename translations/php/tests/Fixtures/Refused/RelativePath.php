<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Node;
use Linked\Shape;

/** Has a path that is no IRI. */
#[LinkedShape(package: '@example/Field_Notes')]
final class RelativePath extends Shape
{
    #[LiteralProperty(path: new Node('not an iri'))]
    public ?string $bad;
}
