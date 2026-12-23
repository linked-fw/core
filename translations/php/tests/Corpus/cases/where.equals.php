<?php

declare(strict_types=1);

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\People\Dog;
use Linked\Tests\Fixtures\People\Metric;
use Linked\Tests\Fixtures\People\PathNode;
use Linked\Tests\Fixtures\People\Person;

return [
    'string' => fn() => Person::select('name')->where(fn($p) => $p->name->equals('Semmy')),
    'integer' => fn() => Metric::select('count')->where('count', 42),
    'decimal' => fn() => Metric::select('score')->where(fn($m) => $m->score->equals(1.5)),
    'boolean' => fn() => Person::select('name')->where(fn($p) => $p->isRealPerson->equals(true)),
    'boolean-false' => fn() => Person::select('name')->where('isRealPerson', false),
    'date-time' => fn() => Person::select('name')->where(fn($p) => $p->birthDate->equals(new DateTimeImmutable('1990-05-17T08:30:15.250Z'))),
    'date' => fn() => Metric::select('count')->where(fn($m) => $m->joinedOn->equals(new DateTimeImmutable('2020-06-15 UTC'))),
    'node' => fn() => Person::select('name')->where(fn($p) => $p->bestFriend->equals(entity('p3'))),
    'subject' => fn() => Person::select('name')->where(fn($p) => $p->equals(entity('p1'))),
    'nested' => fn() => Person::select('name')->where('bestFriend.name', 'Moa'),
    'nested-node' => fn() => Person::select('name')->where(fn($p) => $p->bestFriend->bestFriend->equals(entity('p3'))),
    'empty-string' => fn() => Person::select('name')->where('name', ''),
    'path' => fn() => Person::select('name')->where(fn($p) => $p->name->equals($p->hobby)),
    'path-nested' => fn() => Person::select('name')->where(fn($p) => $p->name->equals($p->bestFriend->name)),
    'eq' => fn() => Metric::select('count')->where('count', '=', 42),
    'complex-path' => fn() => PathNode::select('friendName')->where('friendName', 'Bea'),
    'cast' => fn() => Person::select('name')->where(fn($p) => $p->firstPet->as(Dog::class)->guardDogLevel->equals(3)),
];
