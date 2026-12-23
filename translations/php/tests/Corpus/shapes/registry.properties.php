<?php

declare(strict_types=1);

use Linked\Shacl\NodeShape;
use Linked\Shacl\PropertyShape;
use Linked\Shape;
use Linked\Shapes;
use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\FieldNotes\PressReleaseShape;
use Linked\Tests\Fixtures\People\Employee;

return [
    'own' => fn() => Shapes::of(PressReleaseShape::class)->properties,
    'all' => fn() => Shapes::of(PressReleaseShape::class)->propertiesOfLineage(),
    'unique' => fn() => Shapes::of(PressReleaseShape::class)->allProperties(),
    'unique-employee' => fn() => Shapes::of(Employee::class)->allProperties(),
    'root' => fn() => Shapes::of(Shape::class)->properties,
    'by-label' => fn() => array_map(Shapes::of(Article::class)->property(...), ['title', 'code', 'label', 'nothing']),
    'by-label-own' => fn() => array_map(Shapes::of(Article::class)->ownProperty(...), ['title', 'code']),
    'metamodel' => fn() => [Shapes::of(NodeShape::class)->properties, Shapes::of(PropertyShape::class)->properties],
];
