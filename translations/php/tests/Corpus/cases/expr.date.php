<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Metric;
use Linked\Tests\Fixtures\People\Person;

return [
    'year' => fn() => Person::select(fn($p) => ['x' => $p->birthDate->year()]),
    'month' => fn() => Person::select(fn($p) => ['x' => $p->birthDate->month()]),
    'day' => fn() => Person::select(fn($p) => ['x' => $p->birthDate->day()]),
    'hours' => fn() => Person::select(fn($p) => ['x' => $p->birthDate->hours()]),
    'minutes' => fn() => Person::select(fn($p) => ['x' => $p->birthDate->minutes()]),
    'seconds' => fn() => Person::select(fn($p) => ['x' => $p->birthDate->seconds()]),
    'timezone' => fn() => Person::select(fn($p) => ['x' => $p->birthDate->timezone()]),
    'tz' => fn() => Person::select(fn($p) => ['x' => $p->birthDate->tz()]),
    'date-property' => fn() => Metric::select(fn($m) => ['x' => $m->joinedOn->year()]),
    'where' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->birthDate->year()->gte(2000)),
];
