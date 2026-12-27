<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'path' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->bestFriend->equals($p->firstPet),
    ),
    'subject' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->bestFriend->equals($p),
    ),
    'subject-left' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->equals($p->bestFriend),
    ),
];
