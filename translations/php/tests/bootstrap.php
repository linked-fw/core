<?php

declare(strict_types=1);

use Linked\Package;
use Linked\Prefixes;
use Linked\Shapes;
use Linked\Tests\Fixtures\FieldNotes;
use Linked\Tests\Fixtures\Inventory\Part;
use Linked\Tests\Fixtures\People;

require __DIR__ . '/../vendor/autoload.php';

Prefixes::load([
    'field' => 'https://example.org/field/',
    'ex' => 'https://data.example.org/',
]);
Package::register('@_linked/core', namespace: 'Linked\Tests\Fixtures\People');
Package::register('@example/Field_Notes', namespace: 'Linked\Tests\Fixtures\FieldNotes');
Package::register('acme.inventory', namespace: 'Linked\Tests\Fixtures\Inventory', baseUri: 'https://acme.example.org/');

Shapes::register(
    People\Person::class,
    People\Employee::class,
    People\Pet::class,
    People\Dog::class,
    People\Metric::class,
    People\PathNode::class,
    FieldNotes\Topic::class,
    FieldNotes\Section::class,
    FieldNotes\Entry::class,
    FieldNotes\Article::class,
    FieldNotes\PressReleaseShape::class,
    FieldNotes\Route::class,
    Part::class,
);
