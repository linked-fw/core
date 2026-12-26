<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\People\Person;

return [
    'untyped-property-alone' => fn() => Article::select(fn($a) => $a->title)->where(fn($a) => $a->legacyId),
    'other-datatype' => fn() => Article::select(fn($a) => $a->title)->where(fn($a) => $a->publishedOn),
    'other-datatype-last' => fn() => Article::select(fn($a) => $a->title)->where(fn($a) => $a->published->and($a->publishedOn)),
    'other-datatype-not' => fn() => Article::select(fn($a) => $a->title)->where(fn($a) => $a->publishedOn->not()),
    'relation' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends,
    ),
    'relation-last' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->isRealPerson->and($p->bestFriend),
    ),
    'node' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p,
    ),
];
