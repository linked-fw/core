<?php

declare(strict_types=1);

namespace Linked\Graph;

use Linked\Attribute\LinkedShape;

/** The registry record of a draft graph a dataset owns. */
#[LinkedShape(
    targetClass: 'https://linked.cm/ont/core/DraftGraph',
    package: '@_linked/core',
    description: 'The registry record of a draft graph a dataset owns. (graph registry, draft graph)',
)]
final class DraftGraph extends NamedGraph {}
