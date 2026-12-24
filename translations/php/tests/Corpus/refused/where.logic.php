<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'boolean-property-alone' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->isRealPerson),
    'boolean-property-last' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->equals('Moa')->and($p->isRealPerson)),
    'boolean-property-last-or' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->equals('Moa')->or($p->isRealPerson)),
];
