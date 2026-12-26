<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'outer-relation' => fn() => Person::select(fn($p) => $p->friends->select(fn($f) => [$f->name, $p->bestFriend])),
    'outer-set' => fn() => Person::select(fn($p) => $p->friends->select(fn($f) => [$f->name, $p->nickNames])),
    'outer-node' => fn() => Person::select(fn($p) => $p->friends->select(fn($f) => ['name' => $f->name, 'of' => $p])),
    'outer-size' => fn() => Person::select(fn($p) => $p->friends->select(fn($f) => ['name' => $f->name, 'n' => $p->friends->size()])),
];
