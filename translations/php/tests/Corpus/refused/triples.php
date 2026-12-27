<?php

declare(strict_types=1);

use Linked\Graph\DraftGraph;
use Linked\Node;
use Linked\Query\Triples;

use function Linked\Tests\Corpus\entity;
use function Linked\Tests\Corpus\field;

return [
    'relative' => fn() => Triples::forNode(new Node('p1')),
    'limit-zero' => fn() => Triples::forNode(entity('p1'))->limit(0),
    'limit-fraction' => fn() => Triples::forNode(entity('p1'))->limit(1.5),
    'predicate-alone' => fn() => Triples::forPredicate(field('tag')),
    'graph-from' => fn() => DraftGraph::readContent('urn:graph:draft')->from('urn:graph:a'),
    'empty-graphs' => fn() => Triples::forNode(entity('p1'))->from(),
];
