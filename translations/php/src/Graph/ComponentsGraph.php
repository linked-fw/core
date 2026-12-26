<?php

declare(strict_types=1);

namespace Linked\Graph;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Ontology\LinkedCore;
use Linked\Ontology\Xsd;

/** The registry record of a package's component index graph. */
#[LinkedShape(
    targetClass: LinkedCore::ComponentsGraph,
    package: '@_linked/core',
    description: 'The registry record of a package\'s component index graph. (graph registry, components graph)',
)]
final class ComponentsGraph extends NamedGraph
{
    #[LiteralProperty(path: LinkedCore::package, datatype: Xsd::string)]
    public ?string $package;

    #[LiteralProperty(path: LinkedCore::version, datatype: Xsd::string)]
    public ?string $version;

    #[LiteralProperty(path: LinkedCore::commit, datatype: Xsd::string)]
    public ?string $commit;
}
