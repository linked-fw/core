<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'subject-iri' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->isIri()),
    'subject-blank' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->isBlank()),
    'relation-iri' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->bestFriend->isIri()),
    'relation-blank' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->bestFriend->isBlank()),
    'not' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->isIri()->not()),
    'string-of-node' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->str()->startsWith('https://')),
    'string-of-relation' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->bestFriend->str()->contains('p2')),
];
