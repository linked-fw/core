<?php

declare(strict_types=1);

use Linked\Query\FieldSet;
use Linked\Query\Select;
use Linked\Shapes;

use function Linked\Tests\Corpus\entity;
use function Linked\Tests\Corpus\personByIri;

use Linked\Tests\Fixtures\People\Employee;
use Linked\Tests\Fixtures\People\Person;

return [
    'labels' => fn() => Select::of(Person::class)->select(fn($p) => [$p->name, $p->friends]),
    'shape-iri' => fn() => Select::of(Shapes::byIri('https://linked.cm/shape/core/Person'))->select(FieldSet::for(Shapes::byIri('https://linked.cm/shape/core/Person'), ['name'])),
    'iri-callback' => fn() => Select::of(personByIri())->select(fn($p) => $p->name)->where(fn($p) => $p->name->equals('Moa')),
    'fieldset' => fn() => Select::of(Person::class)->select(FieldSet::for(Person::class, ['name', 'friends.name'])),
    'replaced' => fn() => Person::select(fn($p) => $p->name)->select(fn($p) => $p->hobby),
    // In core the last where() replaces the first; here it adds, so this is the query that results.
    'where-replaced' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->equals('Moa'))->where(fn($p) => $p->hobby->equals('Chess')),
    'everything' => fn() => Person::select(fn($p) => $p->name)
        ->from('urn:graph:a')
        ->minus(Employee::class)
        ->orderBy(fn($p) => $p->name)
        ->where(fn($p) => $p->hobby->equals('Chess'))
        ->forAll([entity('p1'), entity('p2')])
        ->offset(5)
        ->limit(10),
    'where-three' => fn() => Person::select(fn($p) => $p->name)
        ->where(fn($p) => $p->name->equals('Moa'))
        ->where(fn($p) => $p->hobby->equals('Chess'))
        ->where(fn($p) => $p->birthDate->isDefined()),
    'where-or' => fn() => Person::select(fn($p) => $p->name)
        ->where(fn($p) => $p->name->equals('Moa'))
        ->where(fn($p) => $p->hobby->equals('Chess')->or($p->hobby->equals('Go'))),
    'where-quantifier' => fn() => Person::select(fn($p) => $p->name)
        ->where(fn($p) => $p->name->equals('Semmy'))
        ->where(fn($p) => $p->friends->some(fn($f) => $f->name->equals('Jinx'))),
];
