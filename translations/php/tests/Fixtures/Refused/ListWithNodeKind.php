<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\ObjectProperty;
use Linked\Node;
use Linked\Ontology\Shacl;
use Linked\Shape;

/** Gives a list the kind of its members. */
#[LinkedShape(package: '@example/Field_Notes')]
final class ListWithNodeKind extends Shape
{
    /** @var list<Node> */
    #[ObjectProperty(path: 'field:x4', list: true, nodeKind: Shacl::IRI)]
    public array $items;
}
