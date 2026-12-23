<?php

declare(strict_types=1);

use Linked\Query\FieldSet;
use Linked\Tests\Fixtures\People\Person;

return [
    'depth-zero' => fn() => FieldSet::all(Person::class, depth: 0),
];
