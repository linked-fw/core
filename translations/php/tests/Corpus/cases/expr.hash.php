<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'md5' => fn() => Person::select(fn($p) => ['x' => $p->name->md5()]),
    'sha256' => fn() => Person::select(fn($p) => ['x' => $p->name->sha256()]),
    'sha512' => fn() => Person::select(fn($p) => ['x' => $p->name->sha512()]),
];
