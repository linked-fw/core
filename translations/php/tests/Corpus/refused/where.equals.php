<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'node-invalid' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->bestFriend->equals('p3')),
];
