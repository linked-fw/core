<?php

declare(strict_types=1);

use Linked\Node;
use Linked\Query\Graphs;
use Linked\Tests\Fixtures\People\Person;

return [
    'one' => fn() => Person::select('name')->from('https://data.example.org/graph/a'),
    'several' => fn() => Person::select('name')->from(
        'https://data.example.org/graph/b',
        'https://data.example.org/graph/a',
        'https://data.example.org/graph/b',
    ),
    'portable' => fn() => Person::select('name')->from(
        Graphs::DEFAULT,
        Graphs::UNION,
        Graphs::ALL_ONTOLOGIES,
        Graphs::ALL_SHAPES,
        Graphs::REGISTRY,
    ),
    'urn' => fn() => Person::select('name')->from(new Node('urn:graph:a')),
    'last' => fn() => Person::select('name')->from('urn:graph:a')->where('name', 'Moa')->orderBy('name')->limit(1),
    'replaced' => fn() => Person::select('name')->from('urn:graph:a')->from('urn:graph:b'),
];
