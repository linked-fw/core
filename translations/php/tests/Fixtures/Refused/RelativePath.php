<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Node;
use Linked\Shape;

/** Has a path that is no IRI. */
#[LinkedShape(package: '@example/Field_Notes')]
final class RelativePath extends Shape
{
    #[Property(path: new Node('not an iri'))]
    public ?string $bad;
}
