<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'filtered-path' => fn() => Person::select(fn($p) => $p->name)->minus(fn($p) => $p->friends->where(fn($f) => $f->hobby->equals('Go'))),
];
