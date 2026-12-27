<?php

declare(strict_types=1);

namespace Linked\Graph;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Ontology\LinkedCore;
use Linked\Ontology\Xsd;
use Linked\Package;

/** The registry record of a package's ontology graph. */
#[LinkedShape(
    targetClass: LinkedCore::OntologyGraph,
    package: '@_linked/core',
    description: 'The registry record of a package\'s ontology graph. (graph registry, ontology graph)',
)]
final class OntologyGraph extends NamedGraph
{
    #[LiteralProperty(path: LinkedCore::package, datatype: Xsd::string)]
    public ?string $package;

    #[LiteralProperty(path: LinkedCore::version, datatype: Xsd::string)]
    public ?string $version;

    /** @var list<string> */
    #[LiteralProperty(path: LinkedCore::packageHash, datatype: Xsd::string)]
    public array $packageHashes;

    /** The name of the ontology graph of a package. */
    public static function iriFor(string $package): string
    {
        return Package::named($package)->ontologyGraph();
    }
}
