<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'other-id' => fn() => Person::select(fn($p) => $p->name)->inTransaction('t-1')->inTransaction('t-2'),
    'empty-id' => fn() => Person::select(fn($p) => $p->name)->inTransaction(''),
];
