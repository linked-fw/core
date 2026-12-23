<?php

declare(strict_types=1);

use Linked\Query\FieldSet;
use Linked\Shapes;
use Linked\Tests\Fixtures\People\Person;

return [
    'unknown-label' => fn() => FieldSet::of(Person::class, 'nope'),
    'unknown-nested' => fn() => FieldSet::of(Person::class, 'friends.nope'),
    'through-literal' => fn() => FieldSet::of(Person::class, 'name.length'),
    'unknown-shape' => fn() => FieldSet::of(Shapes::byIri('https://example.org/shape/Unknown'), 'name'),
];
