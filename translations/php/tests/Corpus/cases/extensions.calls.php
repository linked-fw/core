<?php

declare(strict_types=1);

use Linked\Query\Expr;

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\FieldNotes\Booking;
use Linked\Tests\Fixtures\FieldNotes\Span;

return [
    'field' => fn() => Booking::select(fn($b) => ['long' => $b->during->measure()]),
    'chain' => fn() => Booking::select(fn($b) => ['long' => $b->during->widen(2)->measure()->round()]),
    'condition' => fn() => Booking::select(fn($b) => $b->name)->where(fn($b) => $b->during->overlaps(new Span('1..5'))),
    'comparison' => fn() => Booking::select(fn($b) => $b->name)->where(fn($b) => $b->during->measure()->gt(3)),
    'equals' => fn() => Booking::select(fn($b) => $b->name)->where(fn($b) => $b->during->equals(new Span('1..5'))),
    'path-argument' => fn() => Booking::select(fn($b) => $b->name)->where(fn($b) => $b->during->overlaps($b->during)),
    'aggregate' => fn() => Booking::select(fn($b) => ['all' => $b->breaks->hull()]),
    'grouped' => fn() => Booking::select(fn($b) => ['name' => $b->name, 'all' => $b->during->hull(), 'n' => Expr::count()])->groupBy('name'),
    'sort' => fn() => Booking::select(fn($b) => $b->name)->orderBy(fn($b) => $b->during->measure()),
    'minus' => fn() => Booking::select(fn($b) => $b->name)->minus(fn($b) => $b->during->overlaps(new Span('1..5'))),
    'match' => fn() => Booking::select(fn($b) => ['others' => Booking::match(fn($o) => $o->during->overlaps($b->during))->select(fn($o) => [$o->name])]),
    'with-min' => fn() => Booking::select(fn($b) => ['first' => $b->name->min(), 'long' => $b->during->measure()]),
    'value-only' => fn() => Booking::select(fn($b) => [$b->name, $b->during]),
    'count' => fn() => Booking::select(fn($b) => $b->name)->where(fn($b) => $b->during->overlaps(new Span('1..5')))->toCount(),
    'ask' => fn() => Booking::select(fn($b) => $b->name)->where(fn($b) => $b->during->overlaps(new Span('1..5')))->toAsk(),
    'create' => fn() => Booking::create(['name' => 'Hall', 'during' => new Span('1..5'), 'breaks' => [new Span('2..3')]]),
    'update' => fn() => Booking::update(fn($b) => ['during' => $b->during->widen(1)])->for(entity('b1')),
    'update-where' => fn() => Booking::update(['name' => 'Hall'])->where(fn($b) => $b->during->measure()->gt(3)),
    'upsert' => fn() => Booking::upsert(fn($b) => ['during' => $b->during->widen(1)])->for(entity('b1')),
    'transaction' => fn() => Booking::deleteWhere(fn($b) => $b->during->measure()->gt(3))->inTransaction('tx-1'),
    'delete' => fn() => Booking::deleteWhere(fn($b) => $b->during->measure()->gt(3)),
];
