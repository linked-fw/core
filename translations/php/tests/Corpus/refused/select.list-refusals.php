<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\People\Person;

return [
    'equals' => fn() => Article::select(fn($p) => $p->title)->where(fn($a) => $a->keywords->equals('x')),
    'one-of' => fn() => Article::select(fn($p) => $p->title)->where(fn($a) => $a->keywords->oneOf(['x'])),
    'count-distinct' => fn() => Article::select(fn($a) => $a->contributors->countDistinct()),
    'select' => fn() => Article::select(fn($a) => $a->contributors->select(fn($c) => $c)),
    'where' => fn() => Article::select(fn($a) => $a->contributors->where(fn($c) => $c->isIri())),
    'as' => fn() => Article::select(fn($a) => $a->contributors->as(Person::class)),
];
