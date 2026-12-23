<?php

declare(strict_types=1);

use Linked\Query\Expr;
use Linked\Tests\Fixtures\People\Person;

return [
    'concat-one' => fn() => Person::select(fn($p) => ['x' => Expr::concat($p->name->str())]),
    'first-defined-one' => fn() => Person::select(fn($p) => ['x' => Expr::firstDefined($p->name->str())]),
];
