<?php

declare(strict_types=1);

namespace Linked\Shacl;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Ontology\Rdfs;
use Linked\Ontology\Shacl;
use Linked\Ontology\Xsd;
use Linked\Shape;

/** A named, ordered part of a shape, which properties join with `group`. */
#[LinkedShape(
    targetClass: Shacl::PropertyGroup,
    package: '@_linked/core',
    description: 'Represents a SHACL PropertyGroup: a labelled, ordered section of a shape that property shapes join through sh:group. (form section, grouping)',
)]
final class PropertyGroup extends Shape
{
    #[LiteralProperty(path: Rdfs::comment)]
    public ?string $description;

    #[LiteralProperty(path: Shacl::order, datatype: Xsd::decimal)]
    public ?float $order;
}
