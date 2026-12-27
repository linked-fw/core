<?php

declare(strict_types=1);

use Linked\Node;
use Linked\Shacl\NodeShape;
use Linked\Shacl\ShapeTurtle;
use Linked\Tests\Fixtures\FieldNotes\Route;
use Linked\Tests\Fixtures\FieldNotes\Section;
use Linked\Tests\Fixtures\FieldNotes\SubTopic;
use Linked\Tests\Fixtures\FieldNotes\Topic;
use Linked\Tests\Fixtures\FieldNotes\Trail;
use Linked\Tests\Fixtures\Inventory\Part;

return [
    'no-prefixes' => fn() => ShapeTurtle::of([Topic::class]),
    'several' => fn() => ShapeTurtle::of([Topic::class, Section::class, Part::class]),
    'several-reversed' => fn() => ShapeTurtle::of([Part::class, Section::class, Topic::class]),
    'repeated' => fn() => ShapeTurtle::of([Topic::class, Topic::class]),
    'blank-nodes' => fn() => ShapeTurtle::of([Trail::class, SubTopic::class]),
    'none' => fn() => ShapeTurtle::of([]),
    'longest' => fn() => ShapeTurtle::of([Topic::class], ['e' => 'https://example.org/', 'field' => 'https://example.org/field/', 'topic' => 'https://example.org/field/Top']),
    'same-namespace' => fn() => ShapeTurtle::of([Topic::class], ['z' => 'https://example.org/field/', 'f' => 'https://example.org/field/']),
    'fixed-again' => fn() => ShapeTurtle::of([], ['sh' => 'http://www.w3.org/ns/shacl#']),
    'own-namespace' => fn() => ShapeTurtle::of([Section::class], ownNamespace: 'https://linked.cm/shape/field-notes/'),
    'fixed-prefix' => fn() => ShapeTurtle::of([], ['sh' => 'https://example.org/']),
    'prefix-name' => fn() => ShapeTurtle::of([], ['1st' => 'https://example.org/']),
    'prefix-namespace' => fn() => ShapeTurtle::of([], ['e' => 'example']),
    'own-namespace-relative' => fn() => ShapeTurtle::of([], ownNamespace: '/shape/'),
    'no-id' => fn() => ShapeTurtle::of([NodeShape::node(['properties' => []])]),
    'negated-path' => fn() => ShapeTurtle::of([Route::class]),
    'invalid-metadata' => fn() => ShapeTurtle::of([NodeShape::node(['id' => 'urn:s', 'properties' => [
        ['id' => 'urn:s.a', 'label' => 'a', 'path' => new Node('urn:p'), 'displayRank' => 2.5],
    ]])]),
    'unsafe-iri' => fn() => ShapeTurtle::of([NodeShape::node(['id' => 'https://example.org/a b', 'properties' => []])]),
];
