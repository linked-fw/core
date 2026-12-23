<?php

declare(strict_types=1);

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\FieldNotes\Status;
use Linked\Tests\Fixtures\FieldNotes\Topic;
use Linked\Tests\Fixtures\People\Employee;
use Linked\Tests\Fixtures\People\Person;

return [
    'subselect-three' => fn() => Person::select(fn($p) => $p->friends->select('name', 'hobby', 'birthDate')),
    'subselect-single-three' => fn() => Person::select(fn($p) => $p->bestFriend->select(fn($b) => [$b->name, $b->hobby, $b->isRealPerson])),
    'path-and-subselect' => fn() => Person::select(fn($p) => [$p->name, $p->friends->select(fn($f) => ['name' => $f->name, 'hobby' => $f->hobby])]),
    'two-subselects' => fn() => Person::select(fn($p) => [
        $p->friends->select(fn($f) => ['name' => $f->name]),
        $p->bestFriend->select(fn($b) => ['hobby' => $b->hobby]),
    ]),
    'subselect-one' => fn() => Person::select(fn($p) => $p->friends->select(fn($f) => ['name' => $f->name, 'hobby' => $f->hobby]))
        ->where(fn($p) => $p->equals(entity('p1')))
        ->one(),
    'minus-chain' => fn() => Person::select('name')->minus(Employee::class)->minus(fn($p) => $p->hobby->equals('Chess')),
    'minus-mixed' => fn() => Person::select('name')->minus(fn($p) => [$p->hobby, $p->bestFriend->name]),
    'computed-named' => fn() => Person::select(fn($p) => ['nameLen' => $p->name->length()]),
    'computed-nested' => fn() => Person::select(fn($p) => $p->bestFriend->name->upper()),
    'computed-in-list' => fn() => Person::select(fn($p) => [$p->name, $p->name->length()]),
    'named-where-computed' => fn() => Person::select(fn($p) => ['name' => $p->name])->where(fn($p) => $p->name->length()->gt(5)),
    'named-where-arithmetic' => fn() => Person::select(fn($p) => ['name' => $p->name])->where(fn($p) => $p->name->length()->plus(10)->lt(100)),
    'named-where-range' => fn() => Person::select(fn($p) => ['name' => $p->name])
        ->where(fn($p) => $p->name->length()->gt(5)->and($p->name->length()->lt(20))),
    'named-where-mixed' => fn() => Person::select(fn($p) => ['name' => $p->name])
        ->where(fn($p) => $p->name->equals('Bob')->and($p->name->length()->gt(3))),
    'named-where-nested' => fn() => Person::select(fn($p) => ['name' => $p->name])->where(fn($p) => $p->bestFriend->name->length()->gt(3)),
    'computed-field-and-where' => fn() => Person::select(fn($p) => ['name' => $p->name, 'nameLen' => $p->name->length()])
        ->where(fn($p) => $p->name->length()->gt(2)),
    'report' => fn() => Article::select(fn($a) => [
        'title' => $a->title,
        'words' => $a->wordCount,
        'long' => $a->wordCount->gt(1000),
        'author' => $a->author->select(fn($p) => ['name' => $p->name, 'friends' => $p->friends->count()]),
        'sections' => $a->sections
            ->where(fn($s) => $s->position->gt(0))
            ->select(fn($s) => [$s->heading, $s->subsections->select('heading')])
            ->orderBy('position')
            ->limit(20),
        'topics' => $a->topics->as(Topic::class)->select('name'),
        'keywords' => $a->keywords,
        'best' => $a->rating->max(),
    ])
        ->where('status', 'in', [Status::Draft, Status::Published])
        ->andWhere('author.name', 'Moa')
        ->andWhere(fn($a) => $a->title->contains('delta'))
        ->minus(fn($a) => $a->published->equals(false))
        ->orderBy(fn($a) => [$a->publishedOn, $a->title->lower()], 'DESC')
        ->limit(10)
        ->offset(20)
        ->from('urn:graph:a', 'urn:graph:b'),
];
