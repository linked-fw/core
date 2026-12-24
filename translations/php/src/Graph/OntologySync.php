<?php

declare(strict_types=1);

namespace Linked\Graph;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Datatype;
use Linked\Node;
use Linked\Shape;

/** What a sync of ontologies last wrote to the default graph. */
#[LinkedShape(
    targetClass: 'https://linked.cm/ont/core/OntologySync',
    package: '@_linked/core',
    description: 'The combined hash of the ontology the \'default\' graph mode of ontology sync last wrote into the default graph. (ontology sync)',
)]
final class OntologySync extends Shape
{
    #[Property(path: new Node('https://linked.cm/ont/core/ontologyHash'), datatype: Datatype::String)]
    public ?string $ontologyHash;
}
