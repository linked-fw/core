<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\ListOf;
use Linked\Node;
use Linked\NodeKind;
use Linked\Shape;

/** Gives a list the kind of its members. */
#[LinkedShape(package: '@example/Field_Notes')]
final class ListWithNodeKind extends Shape
{
    /** @var list<Node> */
    #[Property(path: 'field:x4', list: ListOf::Nodes, nodeKind: NodeKind::Iri)]
    public array $items;
}
