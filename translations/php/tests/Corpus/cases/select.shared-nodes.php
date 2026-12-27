<?php

declare(strict_types=1);

use Linked\Query\Expr;
use Linked\Query\FieldSet;
use Linked\Tests\Fixtures\People\Person;

return [
    'texts' => fn() => Person::select(fn($p) => [$p->name, $p->bestFriend->hobby->sharedAs('hobby'), $p->hobby->sharedAs('hobby')]),
    'matches' => function () {
        return Person::select(function ($p) {
            $hobby = $p->bestFriend->hobby->sharedAs('hobby');

            return [$p->name, $hobby, $p->hobby->sharedWith($hobby)];
        });
    },
    'through-set' => fn() => Person::select(fn($p) => [$p->name, $p->friends->hobby->sharedAs('hobby'), $p->hobby->sharedAs('hobby')]),
    'labels' => fn() => Person::select(FieldSet::for(Person::class, ['name', 'bestFriend.hobby as hobby', 'hobby as hobby'])),
    'named' => fn() => Person::select(fn($p) => ['theirs' => $p->bestFriend->hobby->sharedAs('hobby'), 'own' => $p->hobby->sharedAs('hobby')]),
    'relations' => fn() => Person::select(fn($p) => [$p->friends->sharedAs('mate'), $p->bestFriend->sharedAs('mate')]),
    'subselect' => fn() => Person::select(fn($p) => [$p->friends->sharedAs('mate')->select(fn($f) => [$f->name]), $p->bestFriend->sharedAs('mate')]),
    'filtered' => fn() => Person::select(fn($p) => [
        $p->friends->where(fn($f) => $f->name->equals('Moa'))->sharedAs('mate'),
        $p->bestFriend->sharedAs('mate'),
    ]),
    'nested' => fn() => Person::select(fn($p) => [$p->hobby->sharedAs('hobby'), $p->friends->select(fn($f) => [$f->hobby->sharedAs('hobby')])]),
    'set' => fn() => Person::select(fn($p) => [$p->nickNames->sharedAs('nick'), $p->friends->name->sharedAs('nick')]),
    'set-matches' => fn() => Person::select(fn($p) => [$p->name->sharedAs('nick'), $p->nickNames->sharedAs('nick')]),
    'one' => fn() => Person::select(fn($p) => [$p->name, $p->hobby->sharedAs('hobby')]),
    'with-min' => fn() => Person::select(fn($p) => [
        'a' => $p->hobby->sharedAs('hobby'),
        'b' => $p->bestFriend->hobby->sharedAs('hobby'),
        'first' => $p->friends->name->min(),
    ]),
    'grouped' => fn() => Person::select(fn($p) => [
        'hobby' => $p->hobby->sharedAs('hobby'),
        'mates' => $p->bestFriend->hobby->sharedAs('hobby'),
        'n' => Expr::count(),
    ])->groupBy('hobby', 'mates'),
    'in-condition' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->hobby->sharedAs('hobby')->equals('Go')),
];
