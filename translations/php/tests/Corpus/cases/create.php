<?php

declare(strict_types=1);

use Linked\Clear;
use Linked\Node;
use Linked\Query\Create;
use Linked\Query\Expr;
use Linked\Shapes;

use function Linked\Tests\Corpus\entity;
use function Linked\Tests\Corpus\field;

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\FieldNotes\Status;
use Linked\Tests\Fixtures\People\Employee;
use Linked\Tests\Fixtures\People\Person;

return [
    'literals' => fn() => Person::create(['name' => 'Test Create', 'hobby' => 'Chess']),
    'order' => fn() => Person::create(['hobby' => 'Chess', 'name' => 'Test Create']),
    'every-kind' => fn() => Person::create([
        'name' => 'Moa',
        'birthDate' => new DateTimeImmutable('1990-05-17T00:00:00Z'),
        'isRealPerson' => true,
        'nickNames' => ['Mo', 'M'],
    ]),
    'reference' => fn() => Person::create(['name' => 'Moa', 'bestFriend' => entity('p2')]),
    'references' => fn() => Person::create(['friends' => [entity('p2'), entity('p3')]]),
    'single-in-list' => fn() => Create::of(Person::class)->set(['nickNames' => 'Mo']),
    'empty-list' => fn() => Person::create(['name' => 'Moa', 'friends' => []]),
    'nothing' => fn() => Person::create([]),
    'id' => fn() => Person::create(['name' => 'Moa', 'id' => 'https://data.example.org/moa']),
    'id-reserved-key' => fn() => Person::create(['name' => 'Moa', '__id' => 'https://data.example.org/moa']),
    'with-id' => fn() => Person::create(['name' => 'Moa'])->withId('https://data.example.org/moa'),
    'with-prefixed-id' => fn() => Create::of(Person::class)->set(['name' => 'Moa'])->withId('ex:moa'),
    'prefixed-ids' => fn() => Person::create([
        'id' => 'ex:moa',
        'name' => 'Moa',
        'bestFriend' => new Node('ex:jinx'),
        'friends' => [['id' => 'ex:quinn', 'name' => 'Quinn']],
    ]),
    'undefined' => fn() => Person::create(['name' => 'Moa', 'hobby' => Clear::EvenIfRequired]),
    'null' => fn() => Person::create(['name' => 'Moa', 'hobby' => null]),
    'expression' => fn() => Person::create(['name' => 'Moa', 'birthDate' => Expr::now()]),
    'inherited' => fn() => Employee::create(['name' => 'Moa', 'department' => 'Sales']),
    'constrained' => fn() => Article::create([
        'code' => 'NL-12',
        'title' => 'Birds of the delta',
        'status' => Status::Draft,
        'rating' => 4.5,
        'wordCount' => 1200,
        'tags' => ['birds', 'delta'],
        'published' => false,
        'publishedOn' => new DateTimeImmutable('2024-03-01 UTC'),
        'topics' => [field('Topic1')],
        'license' => field('CC0'),
        'sources' => ['field notes', entity('s1')],
    ]),
    'builder-iri' => fn() => Create::of(Shapes::byIri('https://linked.cm/shape/core/Person'))->set(['name' => 'Moa']),
    'last-set-wins' => fn() => Create::of(Person::class)->set(['name' => 'Moa'])->set(['hobby' => 'Go']),
];
