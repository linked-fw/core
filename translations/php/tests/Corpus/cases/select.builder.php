<?php

declare(strict_types=1);

use Linked\Query\FieldSet;
use Linked\Query\Select;
use Linked\Shapes;

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\People\Employee;
use Linked\Tests\Fixtures\People\Person;

return [
    'labels' => fn() => Select::of(Person::class)->select('name', 'friends'),
    'shape-iri' => fn() => Select::of(Shapes::byIri('https://linked.cm/shape/core/Person'))->select('name'),
    'iri-callback' => fn() => Select::of(Shapes::byIri('https://linked.cm/shape/core/Person'))->select('name')->where('name', 'Moa'),
    'fieldset' => fn() => Select::of(Person::class)->select(FieldSet::of(Person::class, 'name', 'friends.name')),
    'replaced' => fn() => Person::select(fn($p) => $p->name)->select(fn($p) => $p->hobby),
    // In core the last where() replaces the first; here it adds, so this is the query that results.
    'where-replaced' => fn() => Person::select('name')->where('hobby', 'Chess'),
    'everything' => fn() => Person::select('name')
        ->from('urn:graph:a')
        ->minus(Employee::class)
        ->orderBy('name')
        ->where('hobby', 'Chess')
        ->forAll([entity('p1'), entity('p2')])
        ->offset(5)
        ->limit(10),
];
