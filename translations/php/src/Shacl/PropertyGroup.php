<?php

declare(strict_types=1);

namespace Linked\Shacl;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Datatype;
use Linked\Node;
use Linked\Shape;

/** A named, ordered part of a shape, which properties join with `group`. */
#[LinkedShape(
    targetClass: 'http://www.w3.org/ns/shacl#PropertyGroup',
    package: '@_linked/core',
    description: 'Represents a SHACL PropertyGroup: a labelled, ordered section of a shape that property shapes join through sh:group. (form section, grouping)',
)]
final class PropertyGroup extends Shape
{
    #[Property(path: new Node('http://www.w3.org/2000/01/rdf-schema#comment'), datatype: Datatype::Any)]
    public ?string $description;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#order'), datatype: Datatype::Decimal)]
    public ?float $order;
}
