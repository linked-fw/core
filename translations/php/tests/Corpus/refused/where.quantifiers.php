<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'not-a-condition' => fn() => Person::select('name')->where(fn($p) => $p->friends->some(fn($f) => $f->name)),
];
