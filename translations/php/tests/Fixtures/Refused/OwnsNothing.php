<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\ObjectProperty;
use Linked\Node;
use Linked\Ontology\Shacl;
use Linked\Shape;

/** Owns values without saying what they are. */
#[LinkedShape(package: '@example/Field_Notes')]
final class OwnsNothing extends Shape
{
    /** @var list<Node> */
    #[ObjectProperty(path: 'field:x7', nodeKind: Shacl::IRI, contains: true)]
    public array $parts;
}
