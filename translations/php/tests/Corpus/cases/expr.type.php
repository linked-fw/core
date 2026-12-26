<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Metric;
use Linked\Tests\Fixtures\People\Person;

return [
    'str' => fn() => Metric::select(fn($m) => ['x' => $m->count->str()]),
    'str-node' => fn() => Person::select(fn($p) => ['x' => $p->str(), 'y' => $p->bestFriend->str()]),
    'iri' => fn() => Person::select(fn($p) => ['x' => $p->name->iri()]),
    'is-iri' => fn() => Person::select(fn($p) => ['x' => $p->name->isIri(), 'y' => $p->isIri(), 'z' => $p->bestFriend->isIri()]),
    'is-blank' => fn() => Person::select(fn($p) => ['x' => $p->name->isBlank(), 'y' => $p->isBlank(), 'z' => $p->bestFriend->isBlank()]),
    'is-literal' => fn() => Person::select(fn($p) => ['x' => $p->name->isLiteral()]),
    'is-numeric' => fn() => Metric::select(fn($m) => ['x' => $m->count->isNumeric()]),
    'lang' => fn() => Person::select(fn($p) => ['x' => $p->name->lang()]),
    'datatype' => fn() => Metric::select(fn($m) => ['x' => $m->count->datatype()]),
    'lang-where' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->lang()->equals('en')),
];
