<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'outer-path' => fn() => Person::select(fn($p) => $p->friends->select(fn($f) => [$f->name, $p->name])),
    'outer-computed' => fn() => Person::select(fn($p) => $p->friends->select(fn($f) => ['both' => $f->name->concat($p->name)])),
];
