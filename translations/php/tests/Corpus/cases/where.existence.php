<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'defined' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->hobby->isDefined()),
    'not-defined' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->hobby->isNotDefined()),
    'relation' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->bestFriend->isDefined()),
    'relation-not' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->bestFriend->isNotDefined()),
    'nested' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->bestFriend->hobby->isDefined()),
    'and' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->hobby->isDefined()->and($p->name->equals('Moa'))),
    'or' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->hobby->isNotDefined()->or($p->hobby->equals('Chess'))),
];
