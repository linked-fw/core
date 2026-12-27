<?php

declare(strict_types=1);

use Linked\Query\Select;
use Linked\Tests\Fixtures\FieldNotes\PressReleaseShape;
use Linked\Tests\Fixtures\Inventory\Part;
use Linked\Tests\Fixtures\People\Dog;
use Linked\Tests\Fixtures\People\Employee;
use Linked\Tests\Fixtures\People\Metric;
use Linked\Tests\Fixtures\People\Person;

return [
    'shape' => fn() => Person::selectAll(),
    'subclass' => fn() => Employee::selectAll(),
    'three-levels' => fn() => PressReleaseShape::selectAll(),
    'builder' => fn() => Select::of(Metric::class)->selectAll(),
    'relation' => fn() => Person::select(fn($p) => $p->bestFriend->selectAll()),
    'relation-set' => fn() => Person::select(fn($p) => $p->friends->selectAll()),
    'cast' => fn() => Person::select(fn($p) => $p->pets->as(Dog::class)->selectAll()),
    'filtered' => fn() => Person::select(fn($p) => $p->friends->where(fn($f) => $f->name->equals('Moa'))->selectAll()),
    'no-properties' => fn() => Part::selectAll(),
];
