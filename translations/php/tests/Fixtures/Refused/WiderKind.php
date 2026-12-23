<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\NodeKind;
use Linked\Tests\Fixtures\People\Person;

/** Allows nodes where its parent has literals. */
#[LinkedShape(package: '@example/Field_Notes')]
final class WiderKind extends Person
{
    #[Property(nodeKind: [NodeKind::Iri, NodeKind::Literal])]
    public ?string $name;
}
