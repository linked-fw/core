<?php

declare(strict_types=1);

use function Linked\Tests\Corpus\entity;
use function Linked\Tests\Corpus\field;

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\People\Person;

return [
    'literal-set' => fn() => Person::select('name')->where(fn($p) => $p->nickNames->equals('Sem')),
    'through-relation' => fn() => Person::select('name')->where('friends.name', 'Moa'),
    'through-two' => fn() => Person::select('name')->where(fn($p) => $p->friends->friends->name->equals('Moa')),
    'relation-set' => fn() => Person::select('name')->where(fn($p) => $p->friends->equals(entity('p2'))),
    'relation-set-not' => fn() => Person::select('name')->where(fn($p) => $p->friends->equals(entity('p2'))->not()),
    'nested-relation-set' => fn() => Person::select('name')->where(fn($p) => $p->bestFriend->friends->equals(entity('p2'))),
    'untyped-relation' => fn() => Article::select('title')->where(fn($a) => $a->sources->equals(field('Archive'))),
];
