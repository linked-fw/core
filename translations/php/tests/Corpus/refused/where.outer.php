<?php

declare(strict_types=1);

use Linked\Query\One;
use Linked\Tests\Fixtures\People\Person;

return [
    'other-query' => function () {
        /** @var One<Person>|null $other */
        $other = null;
        Person::select(fn($p) => $p->name)->where(function ($p) use (&$other) {
            $other = $p;

            return $p->name->equals('Moa');
        })->toJson();

        \assert($other !== null);

        return Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->some(fn($f) => $f->name->equals($other->name)));
    },
];
