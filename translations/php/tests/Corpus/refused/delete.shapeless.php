<?php

declare(strict_types=1);

use Linked\Shape;

use function Linked\Tests\Corpus\entity;

return [
    'none' => fn() => Shape::delete([]),
    'where' => fn() => Shape::delete(entity('p1'))->where(fn($p) => $p->isIri()),
    'all' => fn() => Shape::delete(entity('p1'))->all(),
    'into' => fn() => Shape::delete(entity('p1'))->into('urn:graph:a'),
];
