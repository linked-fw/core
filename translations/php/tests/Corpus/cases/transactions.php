<?php

declare(strict_types=1);

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\People\Person;

return [
    'select' => fn() => Person::select(fn($p) => $p->name)->from('urn:graph:a')->inTransaction('t-1'),
    'create' => fn() => Person::create(['name' => 'Moa'])->inTransaction('t-1'),
    'update' => fn() => Person::update(['name' => 'Moa'])->for(entity('p1'))->inTransaction('t-1'),
    'delete' => fn() => Person::delete(entity('p1'))->inTransaction('t-1'),
    'count' => fn() => Person::select()->toCount()->inTransaction('t-1'),
    'same-again' => fn() => Person::select(fn($p) => $p->name)->inTransaction('t-1')->inTransaction('t-1'),
    'step-after' => fn() => Person::select(fn($p) => $p->name)->inTransaction('t-1')->limit(3),
    'target-after' => fn() => Person::update(['name' => 'Moa'])->inTransaction('t-1')->for(entity('p1')),
    'count-after' => fn() => Person::select(fn($p) => $p->name)->inTransaction('t-1')->toCount(),
    'exists-after' => fn() => Person::select(fn($p) => $p->name)->inTransaction('t-1')->toAsk(),
];
