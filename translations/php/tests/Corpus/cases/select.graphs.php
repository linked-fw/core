<?php

declare(strict_types=1);

use Linked\Node;
use Linked\Ontology\Graphs;
use Linked\Tests\Fixtures\People\Person;

return [
    'one' => fn() => Person::select(fn($p) => $p->name)->from('https://data.example.org/graph/a'),
    'several' => fn() => Person::select(fn($p) => $p->name)->from(
        'https://data.example.org/graph/b',
        'https://data.example.org/graph/a',
        'https://data.example.org/graph/b',
    ),
    'portable' => fn() => Person::select(fn($p) => $p->name)->from(
        Graphs::default,
        Graphs::union,
        Graphs::allOntologies,
        Graphs::allShapes,
        Graphs::registry,
    ),
    'urn' => fn() => Person::select(fn($p) => $p->name)->from(new Node('urn:graph:a')),
    'last' => fn() => Person::select(fn($p) => $p->name)->from('urn:graph:a')->where(fn($p) => $p->name->equals('Moa'))->orderBy(fn($p) => $p->name)->limit(1),
    'replaced' => fn() => Person::select(fn($p) => $p->name)->from('urn:graph:a')->from('urn:graph:b'),
];
