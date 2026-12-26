<?php

declare(strict_types=1);

use Linked\Query\Triples;

use function Linked\Tests\Corpus\entity;
use function Linked\Tests\Corpus\field;

return [
    'objects' => fn() => Triples::toNode([field('A'), field('B')])->from('urn:graph:a'),
    'objects-predicate' => fn() => Triples::toNode([field('A'), field('B')])->withPredicate(field('topic'))->from('urn:graph:a'),
    'predicates' => fn() => Triples::forPredicate([field('a'), field('b')])->from('urn:graph:a'),
    'predicates-node' => fn() => Triples::forNode(entity('p1'))->withPredicate([field('a'), field('b')]),
    'limit-dropped' => fn() => Triples::toNode([field('A')])->from('urn:graph:a')->limit(5),
    'repeats' => fn() => Triples::toNode([field('A'), field('A')])->from('urn:graph:a'),
    'which-exist' => fn() => Triples::toNode([field('A')])->from('urn:graph:a')->whichExist(...),
    'exists' => fn() => Triples::toNode([field('A')])->from('urn:graph:a')->exists(...),
    'objects-alone' => fn() => Triples::toNode([field('A'), field('B')]),
    'objects-predicate-alone' => fn() => Triples::toNode([field('A')])->withPredicate(field('topic')),
    'objects-none' => fn() => Triples::toNode([])->from('urn:graph:a'),
    'predicates-none' => fn() => Triples::forPredicate([])->from('urn:graph:a'),
    'predicates-to-node' => fn() => Triples::toNode(entity('p1'))->withPredicate([field('a'), field('b')]),
];
