<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'earlier-size' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->where(fn($f) => $f->hobby->equals('Chess'))->friends->size()->gt(1),
    ),
];
