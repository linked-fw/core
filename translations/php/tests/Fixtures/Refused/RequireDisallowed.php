<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;

/** Requires a value where its parent allows none. */
#[LinkedShape(package: '@example/Field_Notes')]
final class RequireDisallowed extends WithoutPosition
{
    #[LiteralProperty(minCount: 1, maxCount: 0)]
    public ?int $position;
}
