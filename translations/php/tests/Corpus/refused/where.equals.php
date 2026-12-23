<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'node-invalid' => fn() => Person::select('name')->where(fn($p) => $p->bestFriend->equals('p3')),
];
