<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'limit-negative' => fn() => Person::select(fn($p) => $p->name)->limit(-1),
    'limit-fraction' => fn() => Person::select(fn($p) => $p->name)->limit(1.5),
    'offset-negative' => fn() => Person::select(fn($p) => $p->name)->offset(-1),
];
