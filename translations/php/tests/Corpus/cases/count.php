<?php

declare(strict_types=1);

use Linked\Ontology\Graphs;
use Linked\Query\QueryContext;

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\People\Employee;
use Linked\Tests\Fixtures\People\Metric;
use Linked\Tests\Fixtures\People\Person;

return [
    'shape' => fn() => Person::count(...),
    'where' => fn() => Person::select()->where(fn($p) => $p->name->equals('Semmy'))->count(...),
    'to-count' => fn() => Person::select()->where(fn($p) => $p->name->equals('Semmy'))->toCount(),
    'projection-dropped' => fn() => Person::select(fn($p) => [$p->name, $p->friends->name])
        ->orderBy(fn($p) => $p->name)
        ->where(fn($p) => $p->name->equals('Semmy'))
        ->limit(10)
        ->offset(20)
        ->toCount(),
    'one-subject' => fn() => Person::select()->for(entity('p1'))->toCount(),
    'subjects' => fn() => Person::select()->forAll([entity('p1'), entity('p2')])->toCount(),
    'minus' => fn() => Person::select()->minus(Employee::class)->minus(fn($p) => $p->hobby)->toCount(),
    'context' => fn() => Person::select()->for(QueryContext::get('user'))->toCount(),
    'nobody' => fn() => Person::select()->for(null)->toCount(),
    'nobody-list' => fn() => Person::select()->forAll([])->toCount(),
    'one' => fn() => Person::select()->one()->toCount(),
    'graphs' => fn() => Person::select()->from('urn:graph:a')->toCount(),
    'graphs-on-count' => fn() => Person::select()->toCount()->from('urn:graph:a', Graphs::default),
    'everything' => fn() => Person::select()
        ->from('urn:graph:a')
        ->minus(Employee::class)
        ->where(fn($p) => $p->name->equals('Moa'))
        ->forAll([entity('p1')])
        ->toCount(),
    'aggregate-where' => fn() => Metric::select()->where(fn($m) => $m->scores->max()->gt(10))->toCount(),
    'context-where' => fn() => Person::select()->where(fn($p) => $p->bestFriend->equals(QueryContext::get('user')))->toCount(),
    'nobody-where' => fn() => Person::select()->where(fn($p) => $p->name->equals('Semmy'))->for(null)->toCount(),
];
