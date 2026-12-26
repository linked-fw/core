<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'bad-flag' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->matches('a', 'g')),
    'bad-replace-flag' => fn() => Person::select(fn($p) => ['x' => $p->name->replace('a', 'b', 'x')]),
];
