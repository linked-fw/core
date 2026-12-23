<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Inventory;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Datatype;
use Linked\Node;
use Linked\Shape;

#[LinkedShape]
final class Part extends Shape
{
    #[Property(path: new Node('https://example.org/field/sku'), datatype: Datatype::Any)]
    public ?string $sku;
}
