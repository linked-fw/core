<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\People\Person;

return [
    'subselect' => fn() => Person::select(fn($p) => ['articles' => Article::match(fn($a) => $a->author->equals($p))->select(fn($a) => [$a->title])]),
    'unnamed' => fn() => Person::select(fn($p) => [$p->name, Article::match(fn($a) => $a->author->equals($p))->select(fn($a) => [$a->title])]),
    'property' => fn() => Person::select(fn($p) => Article::match(fn($a) => $a->author->equals($p))->title),
    'nodes' => fn() => Person::select(fn($p) => ['articles' => Article::match(fn($a) => $a->author->equals($p))]),
    'all' => fn() => Person::select(fn() => ['articles' => Article::match()->select(fn($a) => [$a->title])]),
    'size' => fn() => Person::select(fn($p) => ['n' => Article::match(fn($a) => $a->author->equals($p))->size()]),
    'size-all' => fn() => Person::select(fn() => ['n' => Article::match()->size()]),
    'paging' => fn() => Person::select(fn($p) => [
        'articles' => Article::match(fn($a) => $a->author->equals($p))->select(fn($a) => [$a->title])->orderBy(fn($a) => $a->title)->limit(2),
    ]),
    'nested' => fn() => Person::select(fn($p) => $p->friends->select(fn($f) => [
        'articles' => Article::match(fn($a) => $a->author->equals($f)->and($a->title->equals($p->name)))->select(fn($a) => [$a->title]),
    ])),
    'sort' => fn() => Person::select(fn($p) => $p->name)->orderBy(fn($p) => Article::match(fn($a) => $a->author->equals($p))->title),
];
