<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Inventory;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Node;
use Linked\Shape;

#[LinkedShape]
final class Part extends Shape
{
    #[LiteralProperty(path: new Node('https://example.org/field/sku'))]
    public ?string $sku;
}
