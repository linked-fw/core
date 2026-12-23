<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'condition-first' => fn() => Person::select('name')->where(
        fn($p) => $p->name->equals('Semmy')->and($p->friends->some(fn($f) => $f->name->equals('Jinx'))),
    ),
    'condition-first-or' => fn() => Person::select('name')->where(
        fn($p) => $p->name->equals('Semmy')->or($p->friends->some(fn($f) => $f->name->equals('Jinx'))),
    ),
];
