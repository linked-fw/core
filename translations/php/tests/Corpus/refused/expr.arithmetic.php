<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Metric;

return [
    'power-zero' => fn() => Metric::select(fn($m) => ['x' => $m->count->power(0)]),
    'power-fraction' => fn() => Metric::select(fn($m) => ['x' => $m->count->power(1.5)]),
    'power-large' => fn() => Metric::select(fn($m) => ['x' => $m->count->power(21)]),
];
