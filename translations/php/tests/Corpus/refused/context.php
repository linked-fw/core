<?php

declare(strict_types=1);

use Linked\Query\One;
use Linked\Query\QueryContext;

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\People\Person;

return [
    'path-nested' => function () {
        QueryContext::set('user', entity('p3'), Person::class);
        $user = QueryContext::get('user', Person::class);

        return Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->equals($user->bestFriend->name));
    },
    'quantifier' => function () {
        QueryContext::set('user', entity('p3'), Person::class);
        $user = QueryContext::get('user', Person::class);

        /** @param One<Person> $friend */
        $isMoa = static fn(One $friend) => $friend->name->equals('Moa');

        return Person::select(fn($p) => $p->name)->where(fn() => $user->friends->some($isMoa));
    },
    'subjects-unset' => fn() => Person::select(fn($p) => $p->name)->forAll([QueryContext::get('user'), entity('p1')]),
    'remove-unset' => fn() => Person::update(['friends' => ['remove' => [QueryContext::get('user', Person::class)]]])->for(entity('p1')),
    'sort' => function () {
        QueryContext::set('user', entity('p3'), Person::class);
        $user = QueryContext::get('user', Person::class);

        return Person::select(fn($p) => $p->name)->orderBy(fn() => $user->name);
    },
];
