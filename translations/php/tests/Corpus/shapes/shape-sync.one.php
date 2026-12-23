<?php

declare(strict_types=1);

use Linked\Dataset;
use Linked\Shacl\ShapeSync;
use Linked\Tests\Fixtures\FieldNotes\Topic;

return [
    'new' => fn(Dataset $store) => ShapeSync::one(Topic::class, $store),
    'by-iri' => fn(Dataset $store) => ShapeSync::one('https://linked.cm/shape/field-notes/Topic', $store),
    'unchanged' => fn(Dataset $store) => ShapeSync::one(Topic::class, $store),
    'changed' => fn(Dataset $store) => ShapeSync::one(Topic::class, $store),
    'no-hash' => fn(Dataset $store) => ShapeSync::one(Topic::class, $store),
    'no-answer' => fn(Dataset $store) => ShapeSync::one(Topic::class, $store),
    'other-rows' => fn(Dataset $store) => ShapeSync::one(Topic::class, $store),
    'force' => fn(Dataset $store) => ShapeSync::one(Topic::class, $store, force: true),
];
