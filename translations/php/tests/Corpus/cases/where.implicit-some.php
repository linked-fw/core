<?php

declare(strict_types=1);

use function Linked\Tests\Corpus\entity;
use function Linked\Tests\Corpus\field;

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\People\Person;

return [
    'literal-set' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->nickNames->equals('Sem')),
    'through-relation' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->name->equals('Moa')),
    'through-two' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->friends->name->equals('Moa')),
    'relation-set' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->equals(entity('p2'))),
    'relation-set-not' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->equals(entity('p2'))->not()),
    'nested-relation-set' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->bestFriend->friends->equals(entity('p2'))),
    'untyped-relation' => fn() => Article::select(fn($p) => $p->title)->where(fn($a) => $a->sources->equals(field('Archive'))),
];
