<?php

declare(strict_types=1);

use Linked\Dataset;
use Linked\Query\AskQuery;
use Linked\Query\QueryContext;
use Linked\Shape;

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\People\Employee;
use Linked\Tests\Fixtures\People\Person;
use Linked\Transaction;

return [
    'by-id' => fn() => fn(Dataset|Transaction|null $dataset) => Person::exists(entity('p1'), $dataset),
    'by-string' => fn() => fn(Dataset|Transaction|null $dataset) => Person::exists('ex:p1', $dataset),
    'where' => fn() => Person::select()->where(fn($p) => $p->name->equals('Semmy'))->exists(...),
    'projection-dropped' => fn() => Person::select(fn($p) => $p->friends->name)
        ->orderBy(fn($p) => $p->name)
        ->for(entity('p1'))
        ->offset(10)
        ->limit(50)
        ->toAsk(),
    'subjects' => fn() => Person::select()->forAll([entity('p1'), entity('p2')])->toAsk(),
    'minus' => fn() => Person::select()->minus(Employee::class)->minus(fn($p) => $p->name->equals('Moa'))->toAsk(),
    'graphs' => fn() => Person::select()->from('urn:graph:a')->where(fn($p) => $p->name->equals('Moa'))->toAsk(),
    'quantifier' => fn() => Person::select()->where(fn($p) => $p->friends->some(fn($f) => $f->name->equals('Moa')))->toAsk(),
    'shapeless' => fn() => fn(Dataset|Transaction|null $dataset) => Shape::exists(entity('p1'), $dataset),
    'shapeless-builder' => fn() => AskQuery::forNode(entity('p1')),
    'shapeless-graphs' => fn() => AskQuery::forNode(entity('p1'))->from('urn:graph:a', 'urn:graph:b'),
    'context-where' => fn() => Person::select()->where(fn($p) => $p->bestFriend->equals(QueryContext::get('user')))->toAsk(),
    // What `->for(null)->exists()` would send, if it were sent.
    'nobody-list' => fn() => Person::select()->forAll([])->toAsk(),
    'nobody' => fn() => Person::select()->for(null)->toAsk(),
    'nobody-shapeless' => fn() => AskQuery::forNode(null),
];
