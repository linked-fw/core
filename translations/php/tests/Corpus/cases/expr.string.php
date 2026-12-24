<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'concat' => fn() => Person::select(fn($p) => ['x' => $p->name->concat(' says hello')]),
    'concat-many' => fn() => Person::select(fn($p) => ['x' => $p->name->concat(' (', $p->hobby, ')')]),
    'contains' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->contains('em')),
    'starts-with' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->startsWith('S')),
    'ends-with' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->endsWith('y')),
    'contains-path' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->contains($p->hobby)),
    'substr' => fn() => Person::select(fn($p) => ['x' => $p->name->substr(2)]),
    'substr-length' => fn() => Person::select(fn($p) => ['x' => $p->name->substr(2, 3)]),
    'before' => fn() => Person::select(fn($p) => ['x' => $p->name->before(' ')]),
    'after' => fn() => Person::select(fn($p) => ['x' => $p->name->after(' ')]),
    'replace' => fn() => Person::select(fn($p) => ['x' => $p->name->replace('a', 'b')]),
    'replace-flags' => fn() => Person::select(fn($p) => ['x' => $p->name->replace('^A', 'b', 'i')]),
    'replace-empty-flags' => fn() => Person::select(fn($p) => ['x' => $p->name->replace('a', 'b', '')]),
    'matches' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->matches('^S.*y$')),
    'matches-flags' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->matches('^s', 'ims')),
    'ucase' => fn() => Person::select(fn($p) => ['x' => $p->name->ucase()]),
    'lcase' => fn() => Person::select(fn($p) => ['x' => $p->name->lcase()]),
    'strlen' => fn() => Person::select(fn($p) => ['x' => $p->name->strlen()]),
    'encode-for-uri' => fn() => Person::select(fn($p) => ['x' => $p->name->encodeForUri()]),
];
