<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\People\Employee;
use Linked\Tests\Fixtures\People\Person;

return [
    'one' => fn() => Person::select(fn($p) => $p->friends->select(fn($f) => $f->name)),
    'list' => fn() => Person::select(fn($p) => $p->friends->select(fn($f) => [$f->name, $f->hobby])),
    'single-valued' => fn() => Person::select(fn($p) => $p->bestFriend->select(fn($f) => [$f->name, $f->hobby])),
    'object' => fn() => Person::select(fn($p) => $p->friends->select(fn($f) => ['name' => $f->name, 'pastime' => $f->hobby])),
    'named' => fn() => Person::select(fn($p) => ['circle' => $p->friends->select(fn($f) => ['name' => $f->name])]),
    'nested' => fn() => Person::select(
        fn($p) => $p->friends->select(
            fn($f) => $f->bestFriend->select(fn($b) => $b->friends->select(fn($x) => ['name' => $x->name, 'hobby' => $x->hobby])),
        ),
    ),
    'siblings' => fn() => Person::select(fn($p) => [
        $p->name,
        $p->friends->select(fn($f) => ['name' => $f->name]),
        $p->bestFriend->select(fn($f) => [$f->hobby]),
    ]),
    'nested-path-inside' => fn() => Person::select(fn($p) => $p->friends->select(fn($f) => [$f->bestFriend->name, $f->pets])),
    'after-path' => fn() => Person::select(fn($p) => $p->bestFriend->friends->select(fn($p) => $p->name)),
    'empty' => fn() => Person::select(fn($p) => $p->friends->select(fn() => [])),
    'absent-items' => fn() => Person::select(fn($p) => $p->friends->select(fn($f) => [$f->name, null, null, $f->hobby])),
    'member-itself' => fn() => Person::select(fn($p) => $p->friends->select(fn($f) => ['friend' => $f, 'name' => $f->name])),
    'across-packages' => fn() => Article::select(fn($a) => $a->author->select(fn($p) => [$p->name, $p->bestFriend->name])),
    'subclass' => fn() => Employee::select(fn($e) => $e->bestFriend->select(fn($b) => ['name' => $b->name, 'dept' => $b->department])),
];
