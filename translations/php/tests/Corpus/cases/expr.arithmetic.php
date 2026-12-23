<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\People\Metric;

return [
    'plus' => fn() => Metric::select(fn($m) => ['x' => $m->count->plus(1)]),
    'minus' => fn() => Metric::select(fn($m) => ['x' => $m->count->minus(1)]),
    'times' => fn() => Metric::select(fn($m) => ['x' => $m->count->times(2.5)]),
    'divide' => fn() => Metric::select(fn($m) => ['x' => $m->count->divide(4)]),
    'abs' => fn() => Metric::select(fn($m) => ['x' => $m->score->abs()]),
    'round' => fn() => Metric::select(fn($m) => ['x' => $m->score->round()]),
    'ceil' => fn() => Metric::select(fn($m) => ['x' => $m->score->ceil()]),
    'floor' => fn() => Metric::select(fn($m) => ['x' => $m->score->floor()]),
    'power' => fn() => Metric::select(fn($m) => ['x' => $m->count->power(3)]),
    'power-one' => fn() => Metric::select(fn($m) => ['x' => $m->count->power(1)]),
    'power-of-computed' => fn() => Metric::select(fn($m) => ['x' => $m->count->plus(1)->power(2)]),
    'chain' => fn() => Metric::select(fn($m) => ['x' => $m->count->plus(10)->times(2)->minus(1)]),
    'other-property' => fn() => Metric::select(fn($m) => ['x' => $m->score->times($m->rating)]),
    'nested-argument' => fn() => Metric::select(fn($m) => ['x' => $m->score->times($m->rating->plus(1))]),
    'nested-path' => fn() => Article::select(fn($a) => ['x' => $a->wordCount->plus($a->author->name->length())]),
];
