<?php

declare(strict_types=1);

use Linked\Shapes;
use Linked\Tests\Fixtures\Refused;

return [
    'dollar' => fn() => Shapes::of(Refused\DollarLabel::class),
    'and' => fn() => Shapes::of(Refused\AndLabel::class),
];
