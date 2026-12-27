<?php

declare(strict_types=1);

use function Linked\Tests\Corpus\entity;
use function Linked\Tests\Corpus\field;

use Linked\Tests\Fixtures\FieldNotes\Notice;
use Linked\Tests\Fixtures\People\Metric;
use Linked\Tests\Fixtures\People\Person;

return [
    'strings' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->hobby->oneOf(['Chess', 'Go'])),
    'not-strings' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->hobby->notOneOf(['Golf'])),
    'numbers' => fn() => Metric::select(fn($p) => $p->count)->where(fn($p) => $p->count->oneOf([1, 2, 3.5])),
    'dates' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->birthDate->oneOf([new DateTimeImmutable('2000-01-01 UTC'), new DateTimeImmutable('2001-01-01 UTC')]),
    ),
    'nodes' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->bestFriend->oneOf([entity('p1'), entity('p2')])),
    'node-paths' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->bestFriend->oneOf([$p->firstPet, $p])),
    'not-nodes' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->bestFriend->notOneOf([entity('p1')])),
    'subject' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->oneOf([entity('p1'), entity('p2')])),
    'subject-not' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->notOneOf([entity('p1')])),
    'computed-members' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->oneOf([$p->hobby->str(), 'Moa'])),
    'empty' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->hobby->oneOf([])),
    'computed' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->lcase()->oneOf(['moa', 'jinx'])),
    'computed-not' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->lcase()->notOneOf(['moa'])),
    'negated' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->hobby->oneOf(['Chess'])->not()),
    'nodes-and-literals' => fn() => Notice::select(fn($p) => $p->digits)->where(fn($p) => $p->about->oneOf(['x', field('About')])),
];
