<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'twice' => fn() => Person::select(
        fn($p) => $p->friends->where(fn($f) => $f->name->equals('Moa'))->friends->where(fn($f) => $f->name->equals('Jinx')),
    ),
    'not-a-condition' => fn() => Person::select(fn($p) => $p->friends->where(fn($f) => $f->name)),
    'outer-path' => fn() => Person::select(fn($p) => $p->friends->where(fn($f) => $f->name->equals($p->name))->name),
    'computed' => fn() => Person::select(fn($p) => ['len' => $p->friends->where(fn($f) => $f->hobby->equals('Go'))->name->min()]),
];
