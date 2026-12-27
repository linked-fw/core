<?php

declare(strict_types=1);

use Linked\Dataset;
use Linked\Shacl\ShapeSync;
use Linked\Shape;
use Linked\Shapes;
use Linked\Tests\Fixtures\FieldNotes\Clash;
use Linked\Tests\Fixtures\FieldNotes\Route;
use Linked\Tests\Fixtures\FieldNotes\Section;
use Linked\Tests\Fixtures\FieldNotes\Topic;
use Linked\Tests\Fixtures\People\Person;

return [
    'unknown-iri' => fn(Dataset $store) => ShapeSync::one('https://linked.cm/shape/field-notes/Nothing', $store),
    'no-shape' => fn(Dataset $store) => ShapeSync::one(stdClass::class, $store),
    'core-package' => fn(Dataset $store) => ShapeSync::one(Person::class, $store),
    'built-in' => fn(Dataset $store) => ShapeSync::one(Shape::class, $store),
    'generated-iri' => fn(Dataset $store) => Shapes::with([Section::class, Clash::class], static fn() => ShapeSync::one(Section::class, $store)),
    'generated-iri-all' => fn(Dataset $store) => ShapeSync::all($store),
    'negated-path' => fn(Dataset $store) => ShapeSync::one(Route::class, $store),
    'negated-path-all' => fn(Dataset $store) => ShapeSync::all($store),
    'negated-path-force' => fn(Dataset $store) => ShapeSync::all($store, force: true),
    'read-fails' => fn(Dataset $store) => ShapeSync::one(Topic::class, $store),
    'read-fails-all' => fn(Dataset $store) => ShapeSync::all($store),
    'delete-fails' => fn(Dataset $store) => ShapeSync::one(Topic::class, $store),
    'create-fails' => fn(Dataset $store) => ShapeSync::one(Topic::class, $store),
    'one-task-fails' => fn(Dataset $store) => ShapeSync::all($store),
];
