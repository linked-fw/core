<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'unknown-prefix' => fn() => Person::select('name')->for('nope:p1'),
    'no-iri' => fn() => Person::select('name')->for('p1'),
];
