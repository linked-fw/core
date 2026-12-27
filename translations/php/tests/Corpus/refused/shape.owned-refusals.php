<?php

declare(strict_types=1);

use Linked\Shapes;
use Linked\Tests\Fixtures\Refused;

return [
    'without-shape' => fn() => Shapes::of(Refused\OwnsNothing::class),
];
