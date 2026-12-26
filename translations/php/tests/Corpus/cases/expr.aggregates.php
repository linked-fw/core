<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Metric;
use Linked\Tests\Fixtures\People\Person;

return [
    'count-distinct' => fn() => Person::select(fn($p) => ['x' => $p->hobby->countDistinct()]),
    'count-distinct-relation' => fn() => Person::select(fn($p) => ['x' => $p->bestFriend->countDistinct()]),
    'min' => fn() => Person::select(fn($p) => ['first' => $p->nickNames->min()]),
    'max' => fn() => Metric::select(fn($m) => ['best' => $m->scores->max()]),
    'min-max' => fn() => Metric::select(fn($m) => ['low' => $m->scores->min(), 'high' => $m->scores->max()]),
    'min-single' => fn() => Metric::select(fn($m) => ['x' => $m->score->min()]),
    'subselect' => fn() => Person::select(fn($p) => $p->friends->select(fn($f) => ['first' => $f->nickNames->min()])),
    'where' => fn() => Metric::select(fn($p) => $p->count)->where(fn($m) => $m->scores->max()->gt(10)),
    'arithmetic' => fn() => Metric::select(fn($m) => ['spread' => $m->scores->max()->minus($m->scores->min())->round()]),
    'arithmetic-all' => fn() => Metric::select(fn($m) => [
        'a' => $m->scores->max()->plus(1),
        'b' => $m->scores->max()->times(2),
        'c' => $m->scores->max()->divide(2),
        'd' => $m->scores->max()->abs(),
        'e' => $m->scores->max()->ceil(),
        'f' => $m->scores->max()->floor(),
    ]),
];
