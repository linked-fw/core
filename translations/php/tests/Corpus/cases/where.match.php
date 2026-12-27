<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\FieldNotes\Topic;
use Linked\Tests\Fixtures\People\Person;

return [
    'some' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => Article::match(fn($a) => $a->author->equals($p))->some(),
    ),
    'some-condition' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => Article::match(fn($a) => $a->author->equals($p))->some(fn($a) => $a->title->equals('Dikes')),
    ),
    'none' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => Article::match(fn($a) => $a->author->equals($p))->none(),
    ),
    'every' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => Article::match(fn($a) => $a->author->equals($p))->every(fn($a) => $a->title->equals('Dikes')),
    ),
    'every-node' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => Article::match()->some(fn($a) => $a->title->equals($p->name)),
    ),
    'size' => fn() => Person::select(fn($p) => $p->name)->where(fn() => Article::match()->size()->gt(1)),
    'then-relation' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => Article::match(fn($a) => $a->author->equals($p))->author->friends->some(fn($f) => $f->name->equals('Moa')),
    ),
    'cast-relation' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => Article::match(fn($a) => $a->author->equals($p))->topics->as(Topic::class)->some(fn($t) => $t->name->equals('Birds')),
    ),
    'nested' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->some(
            fn($f) => Article::match(fn($a) => $a->author->equals($f)->and($a->title->equals($p->name)))->some(),
        ),
    ),
    'minus' => fn() => Person::select(fn($p) => $p->name)->minus(fn($p) => Article::match(fn($a) => $a->author->equals($p))->some()),
    'delete' => fn() => Person::deleteWhere(fn($p) => Article::match(fn($a) => $a->author->equals($p))->none()),
];
