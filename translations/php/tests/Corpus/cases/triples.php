<?php

declare(strict_types=1);

use Linked\Graph\DraftGraph;
use Linked\Graph\NamedGraph;
use Linked\Query\Triples;

use function Linked\Tests\Corpus\entity;
use function Linked\Tests\Corpus\field;

return [
    'node' => fn() => Triples::forNode(entity('p1')),
    'to-node' => fn() => Triples::toNode(entity('p1')),
    'predicate' => fn() => Triples::forPredicate(field('tag'))->from('urn:graph:a'),
    'node-predicate' => fn() => Triples::forNode(entity('p1'))->withPredicate(field('tag')),
    'to-node-predicate' => fn() => Triples::toNode(entity('p1'))->withPredicate(field('tag')),
    'graphs' => fn() => Triples::forNode(entity('p1'))->from('urn:graph:b', 'urn:graph:a', 'urn:graph:b'),
    'everything' => fn() => Triples::forNode(entity('p1'))->limit(10)->from('urn:graph:a')->withPredicate(field('tag')),
    'graph' => fn() => DraftGraph::readContent('urn:graph:draft'),
    'graph-limit' => fn() => NamedGraph::readContent('urn:graph:draft')->limit(1001),
    'exec' => fn() => Triples::forNode(entity('p1'))->exec(...),
    'exists' => fn() => Triples::forNode(entity('p1'))->limit(10)->exists(...),
];
