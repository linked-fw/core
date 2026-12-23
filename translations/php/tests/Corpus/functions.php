<?php

declare(strict_types=1);

namespace Linked\Tests\Corpus;

use Linked\Node;

/** A node of the example data. */
function entity(string $name): Node
{
    return new Node('linked://tmp/entities/' . $name);
}

/** A name of the field notes. */
function field(string $name): Node
{
    return new Node('https://example.org/field/' . $name);
}
