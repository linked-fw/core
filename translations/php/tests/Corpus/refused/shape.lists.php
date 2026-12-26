<?php

declare(strict_types=1);

use Linked\Shapes;
use Linked\Tests\Fixtures\Refused;

return [
    'with-shape' => fn() => Shapes::of(Refused\ListWithShape::class),
    'with-datatype' => fn() => Shapes::of(Refused\ListWithDatatype::class),
    'with-max-count' => fn() => Shapes::of(Refused\ListWithMaxCount::class),
    'with-node-kind' => fn() => Shapes::of(Refused\ListWithNodeKind::class),
];
