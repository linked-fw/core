<?php

declare(strict_types=1);

use function Linked\Tests\Corpus\field;

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\FieldNotes\Topic;

return [
    'relation' => fn() => Article::select(fn($a) => [$a->topics, $a->mainTopic]),
    'root-properties' => fn() => Article::select(fn($a) => [$a->topics->label, $a->mainTopic->label]),
    'path' => fn() => Article::select(fn($a) => $a->topics->as(Topic::class)->name),
    'path-single' => fn() => Article::select(fn($a) => $a->mainTopic->as(Topic::class)->name),
    'subselect' => fn() => Article::select(fn($a) => $a->topics->as(Topic::class)->select(fn($t) => [$t->name])),
    'subselect-root' => fn() => Article::select(fn($a) => $a->topics->select(fn($t) => [$t->label])),
    'filter' => fn() => Article::select(fn($a) => $a->topics->as(Topic::class)->where(fn($t) => $t->name->equals('Birds'))->name),
    'quantifier' => fn() => Article::select(fn($p) => $p->title)->where(
        fn($a) => $a->topics->as(Topic::class)->some(fn($t) => $t->name->equals('Birds')),
    ),
    'nested-quantifier' => fn() => Article::select(fn($p) => $p->title)->where(
        fn($a) => $a->topics->as(Topic::class)->some(fn($t) => $t->broader->every(fn($b) => $b->name->equals('Nature'))),
    ),
    'equals' => fn() => Article::select(fn($p) => $p->title)->where(fn($a) => $a->topics->equals(field('Topic1'))),
    'sort' => fn() => Article::select(fn($p) => $p->title)->orderBy(fn($a) => $a->topics->as(Topic::class)->name),
];
