<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'not-a-condition' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->some(fn($f) => $f->name)),
];
