<?php

declare(strict_types=1);

use Linked\Query\Triples;

use function Linked\Tests\Corpus\field;

return [
    'two-lists' => fn() => Triples::toNode([field('A')])->withPredicate([field('b')]),
    'exec' => fn() => Triples::toNode([field('A')])->from('urn:graph:a')->exec(...),
    'one-term' => fn() => Triples::toNode(field('A'))->from('urn:graph:a')->whichExist(...),
    'predicates-alone' => fn() => Triples::forPredicate([field('a')]),
];
