<?php

declare(strict_types=1);

use Linked\Shape;
use Linked\Shapes;
use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\FieldNotes\SubTopic;
use Linked\Tests\Fixtures\Inventory\Crate;

return [
    'own' => fn() => Shapes::of(Article::class)->targetClass,
    'inherited' => fn() => Shapes::of(SubTopic::class)->targetClass,
    'none' => fn() => [Shapes::of(Crate::class)->targetClass, Shapes::of(Shape::class)->targetClass],
    'one' => fn() => Shapes::describing('field:Article'),
    'several' => fn() => Shapes::describing('field:Trail'),
    'sub-shape-left-out' => fn() => Shapes::describing('field:Topic'),
    'sub-shape-class' => fn() => Shapes::describing('field:PressRelease'),
    'unknown' => fn() => Shapes::describing('field:Nothing'),
];
