<?php

declare(strict_types=1);

use Linked\Query\FieldSet;
use Linked\Shapes;
use Linked\Tests\Fixtures\People\Person;

return [
    'unknown-label' => fn() => FieldSet::for(Person::class, ['nope']),
    'unknown-nested' => fn() => FieldSet::for(Person::class, ['friends.nope']),
    'through-literal' => fn() => FieldSet::for(Person::class, ['name.length']),
    'unknown-shape' => fn() => FieldSet::for(Shapes::byIri('https://example.org/shape/Unknown'), ['name']),
];
