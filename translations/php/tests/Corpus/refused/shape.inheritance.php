<?php

declare(strict_types=1);

use Linked\Shapes;
use Linked\Tests\Fixtures\Refused;

return [
    'lower-min' => fn() => Shapes::of(Refused\LowerMin::class),
    'higher-max' => fn() => Shapes::of(Refused\HigherMax::class),
    'other-datatype' => fn() => Shapes::of(Refused\OtherDatatype::class),
    'other-path' => fn() => Shapes::of(Refused\OtherPath::class),
    'other-shape' => fn() => Shapes::of(Refused\OtherShape::class),
    'wider-kind' => fn() => Shapes::of(Refused\WiderKind::class),
    'not-owned' => fn() => Shapes::of(Refused\NotOwned::class),
    'list' => fn() => Shapes::of(Refused\NowAList::class),
    'deactivate' => fn() => Shapes::of(Refused\Deactivates::class),
    'same-path' => fn() => Shapes::of(Refused\SamePath::class),
];
