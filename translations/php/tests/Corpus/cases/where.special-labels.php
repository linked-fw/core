<?php

declare(strict_types=1);

use function Linked\Tests\Corpus\field;

use Linked\Tests\Fixtures\People\Metric;
use Linked\Tests\Fixtures\People\Person;

return [
    'type' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->label->equals('Moa')),
    'type-property' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->type->equals(field('Topic'))),
    'count-property' => fn() => Metric::select(fn($p) => $p->count)->where(fn($m) => $m->count->gt(1)->and($m->score->gt(1))),
];
