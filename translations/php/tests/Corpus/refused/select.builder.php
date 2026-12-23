<?php

declare(strict_types=1);

use Linked\Query\Select;
use Linked\Shapes;
use Linked\Tests\Fixtures\People\Person;

return [
    'unknown-shape' => fn() => Select::of(Shapes::byIri('https://example.org/shape/Unknown'))->select('name'),
    'unknown-label' => fn() => Person::select('nope'),
    'unknown-property' => fn() => Person::select(fn($p) => $p->nope),
    'unknown-nested' => fn() => Person::select(fn($p) => $p->bestFriend->nope),
];
