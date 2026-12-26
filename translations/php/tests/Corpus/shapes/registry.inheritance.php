<?php

declare(strict_types=1);

use Linked\Shape;
use Linked\Shapes;
use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\FieldNotes\Entry;
use Linked\Tests\Fixtures\FieldNotes\PressReleaseShape;
use Linked\Tests\Fixtures\FieldNotes\SubTopic;
use Linked\Tests\Fixtures\FieldNotes\Topic;
use Linked\Tests\Fixtures\People\Dog;
use Linked\Tests\Fixtures\People\Person;
use Linked\Tests\Fixtures\People\Pet;

return [
    'super' => fn() => Shapes::of(PressReleaseShape::class)->superShapes(),
    'super-one' => fn() => Shapes::of(Topic::class)->superShapes(),
    'super-root' => fn() => Shapes::of(Shape::class)->superShapes(),
    'sub' => fn() => Shapes::extending(Entry::class),
    'sub-direct' => fn() => [Shapes::extending(Person::class), Shapes::extending(Pet::class)],
    'sub-none' => fn() => Shapes::extending(Dog::class),
    'sub-root' => fn() => Shapes::extending(Shape::class),
    'is-sub' => fn() => [
        Shapes::of(PressReleaseShape::class)->isSubShapeOf(Shapes::of(Entry::class)),
        Shapes::of(PressReleaseShape::class)->isSubShapeOf(Shapes::of(Article::class)),
        Shapes::of(Topic::class)->isSubShapeOf(Shapes::of(Shape::class)),
    ],
    'is-not-sub' => fn() => [
        Shapes::of(Entry::class)->isSubShapeOf(Shapes::of(Entry::class)),
        Shapes::of(Entry::class)->isSubShapeOf(Shapes::of(Article::class)),
        Shapes::of(Topic::class)->isSubShapeOf(Shapes::of(SubTopic::class)),
    ],
];
