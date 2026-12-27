<?php

declare(strict_types=1);

use Linked\Query\Delete;

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\People\Person;

return [
    'none' => fn() => Person::delete([]),
    'no-mode' => fn() => Delete::of(Person::class),
    'into' => fn() => Person::delete(entity('p1'))->into('urn:graph:a'),
    'where-after-ids' => fn() => Person::delete([entity('p1')])->where(fn($p) => $p->name->equals('Moa')),
    'all-after-where' => fn() => Delete::of(Person::class)->where(fn($p) => $p->name->equals('Moa'))->all(),
    // @phpstan-ignore argument.type
    'all-list' => fn() => Person::deleteAll([entity('p1')]),
    // @phpstan-ignore argument.type
    'all-builder-list' => fn() => Delete::of(Person::class)->all([]),
];
