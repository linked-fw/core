<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'filtered' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->where(fn($f) => $f->name->equals('Moa'))->size()->gt(1),
    ),
];
