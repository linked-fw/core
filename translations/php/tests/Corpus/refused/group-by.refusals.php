<?php

declare(strict_types=1);

use Linked\Query\Expr;

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\People\Metric;
use Linked\Tests\Fixtures\People\Person;
use Linked\Tests\Fixtures\People\PersonCard;

return [
    'no-keys' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])->groupBy(),
    'unknown-key' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])->groupBy('nope'),
    'list-form' => fn() => Person::select(fn($p) => [$p->hobby])->groupBy('hobby'),
    'field-not-key' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'name' => $p->name, 'n' => Expr::count()])->groupBy('hobby'),
    'aggregate-key' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])->groupBy('hobby', 'n'),
    'computed-key' => fn() => Person::select(fn($p) => ['len' => $p->name->strlen(), 'n' => Expr::count()])->groupBy('len'),
    'subselect-field' => fn() => Person::select(
        fn($p) => ['hobby' => $p->hobby, 'f' => $p->friends->select(fn($f) => ['name' => $f->name])],
    )->groupBy('hobby'),
    'filtered-field' => fn() => Person::select(
        fn($p) => ['x' => $p->friends->where(fn($f) => $f->name->equals('Moa'))->name, 'n' => Expr::count()],
    )->groupBy('x'),
    'mixed-aggregate' => fn() => Metric::select(fn($m) => ['c' => $m->count, 'x' => $m->score->max()->plus($m->rating->abs())])->groupBy('c'),
    'after-for' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])->for(entity('p1'))->groupBy('hobby'),
    'after-one' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])->one()->groupBy('hobby'),
    'after-order' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])->orderBy(fn($p) => $p->name)->groupBy('hobby'),
    'after-preload' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])
        ->preload('bestFriend', PersonCard::class)
        ->groupBy('hobby'),
    'aggregate-where' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])
        ->where(fn($p) => $p->friends->size()->gt(1))
        ->groupBy('hobby'),
    'order-unknown' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])->groupBy('hobby')->orderBy('nope'),
    'having-unknown' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])->groupBy('hobby')->having('nope', fn($nope) => $nope->gt(1)),
    'having-not-a-condition' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])->groupBy('hobby')->having('n', fn() => true),
];
