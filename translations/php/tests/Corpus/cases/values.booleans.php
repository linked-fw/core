<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'true' => fn() => Person::create(['isRealPerson' => true]),
    'false' => fn() => Person::create(['isRealPerson' => false]),
];
