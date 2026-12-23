<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Node;
use Linked\NodeKind;
use Linked\Shape;

/** Owns values without saying what they are. */
#[LinkedShape(package: '@example/Field_Notes')]
final class OwnsNothing extends Shape
{
    /** @var list<Node> */
    #[Property(path: 'field:x7', nodeKind: NodeKind::Iri, contains: true)]
    public array $parts;
}
