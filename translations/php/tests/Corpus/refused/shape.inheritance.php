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
    'disallow-required' => fn() => Shapes::of(Refused\DisallowRequired::class),
    'disallow-required-above' => fn() => Shapes::of(Refused\DisallowRequiredAbove::class),
    'max-below-min' => fn() => Shapes::of(Refused\MaxBelowMin::class),
    'min-above-max' => fn() => Shapes::of(Refused\MinAboveMax::class),
    'require-disallowed' => fn() => Shapes::of(Refused\RequireDisallowed::class),
    'same-path' => fn() => Shapes::of(Refused\SamePath::class),
];
