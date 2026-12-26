<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedProperty;
use Linked\Attribute\LinkedShape;
use Linked\Ontology\Shacl;
use Linked\Tests\Fixtures\People\Person;

/** Allows nodes where its parent has literals. */
#[LinkedShape(package: '@example/Field_Notes')]
final class WiderKind extends Person
{
    #[LinkedProperty(nodeKind: [Shacl::IRI, Shacl::Literal])]
    public ?string $name;
}
