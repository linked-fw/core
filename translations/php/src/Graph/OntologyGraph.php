<?php

declare(strict_types=1);

namespace Linked\Graph;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Datatype;
use Linked\Node;
use Linked\Package;

/** The registry record of a package's ontology graph. */
#[LinkedShape(
    targetClass: 'https://linked.cm/ont/core/OntologyGraph',
    package: '@_linked/core',
    description: 'The registry record of a package\'s ontology graph. (graph registry, ontology graph)',
)]
final class OntologyGraph extends NamedGraph
{
    #[Property(path: new Node('https://linked.cm/ont/core/package'), datatype: Datatype::String)]
    public ?string $package;

    #[Property(path: new Node('https://linked.cm/ont/core/version'), datatype: Datatype::String)]
    public ?string $version;

    /** @var list<string> */
    #[Property(path: new Node('https://linked.cm/ont/core/packageHash'), datatype: Datatype::String)]
    public array $packageHashes;

    /** The name of the ontology graph of a package. */
    public static function iriFor(string $package): string
    {
        return Package::named($package)->ontologyGraph();
    }
}
