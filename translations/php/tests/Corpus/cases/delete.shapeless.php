<?php

declare(strict_types=1);

use Linked\Query\Delete;
use Linked\Shape;

use function Linked\Tests\Corpus\entity;

return [
    'one' => fn() => Shape::delete(entity('p1')),
    'several' => fn() => Shape::delete([entity('p1'), entity('p2')]),
    'builder' => fn() => Delete::of(Shape::class, 'ex:p1'),
];
