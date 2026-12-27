<?php

declare(strict_types=1);

use Linked\Query\FieldSet;
use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\People\Employee;
use Linked\Tests\Fixtures\People\Person;
use Linked\Tests\Fixtures\People\Pet;

return [
    'all' => fn() => FieldSet::all(Person::class),
    'subclass' => fn() => FieldSet::all(Employee::class),
    'depth-one' => fn() => FieldSet::all(Person::class, depth: 1),
    'depth-two' => fn() => FieldSet::all(Article::class, depth: 2),
    'depth-self' => fn() => FieldSet::all(Pet::class, depth: 3),
];
