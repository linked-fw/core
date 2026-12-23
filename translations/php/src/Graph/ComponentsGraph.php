<?php

declare(strict_types=1);

namespace Linked\Graph;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Node;

/** The registry record of a package's component index graph. */
#[LinkedShape(
    targetClass: 'https://linked.cm/ont/core/ComponentsGraph',
    package: '@_linked/core',
    description: 'The registry record of a package\'s component index graph. (graph registry, components graph)',
)]
final class ComponentsGraph extends NamedGraph
{
    #[Property(path: new Node('https://linked.cm/ont/core/package'))]
    public ?string $package;

    #[Property(path: new Node('https://linked.cm/ont/core/version'))]
    public ?string $version;

    #[Property(path: new Node('https://linked.cm/ont/core/commit'))]
    public ?string $commit;
}
