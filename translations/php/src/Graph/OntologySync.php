<?php

declare(strict_types=1);

namespace Linked\Graph;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Ontology\LinkedCore;
use Linked\Ontology\Xsd;
use Linked\Shape;

/** What a sync of ontologies last wrote to the default graph. */
#[LinkedShape(
    targetClass: LinkedCore::OntologySync,
    package: '@_linked/core',
    description: 'The combined hash of the ontology the \'default\' graph mode of ontology sync last wrote into the default graph. (ontology sync)',
)]
final class OntologySync extends Shape
{
    #[LiteralProperty(path: LinkedCore::ontologyHash, datatype: Xsd::string)]
    public ?string $ontologyHash;
}
