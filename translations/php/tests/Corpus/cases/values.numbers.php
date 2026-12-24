<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Metric;

return [
    'integer' => fn() => Metric::create(['count' => 1, 'score' => 1.0]),
    'negative' => fn() => Metric::create(['count' => -17, 'score' => -0.25]),
    'decimal' => fn() => Metric::create(['score' => 0.1, 'rating' => 3.141592653589793]),
    'sum' => fn() => Metric::create(['score' => 0.1 + 0.2]),
    'large' => fn() => Metric::create(['rating' => 100000000000000000000.0, 'score' => 123456789012345680000.0]),
    'exponent' => fn() => Metric::create(['rating' => 1e21, 'score' => 1.5e300]),
    'small' => fn() => Metric::create(['rating' => 0.000001, 'score' => 0.00000123]),
    'small-exponent' => fn() => Metric::create(['rating' => 1e-7, 'score' => 1.5e-10]),
    'negative-zero' => fn() => Metric::create(['score' => -0.0]),
    'max-safe' => fn() => Metric::create(['views' => 9007199254740991]),
    'where' => fn() => Metric::select(fn($p) => $p->count)->where(fn($m) => $m->rating->gt(1e21)->and($m->score->lt(1e-7))),
    'double-extremes' => fn() => Metric::create(['rating' => PHP_FLOAT_MAX, 'score' => 5e-324]),
];
