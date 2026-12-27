<?php

declare(strict_types=1);

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\FieldNotes\Status;
use Linked\Tests\Fixtures\FieldNotes\Topic;
use Linked\Tests\Fixtures\People\Employee;
use Linked\Tests\Fixtures\People\Person;

return [
    'subselect-three' => fn() => Person::select(fn($p) => $p->friends->select(fn($p) => [$p->name, $p->hobby, $p->birthDate])),
    'subselect-single-three' => fn() => Person::select(fn($p) => $p->bestFriend->select(fn($b) => [$b->name, $b->hobby, $b->isRealPerson])),
    'path-and-subselect' => fn() => Person::select(fn($p) => [$p->name, $p->friends->select(fn($f) => ['name' => $f->name, 'hobby' => $f->hobby])]),
    'two-subselects' => fn() => Person::select(fn($p) => [
        $p->friends->select(fn($f) => ['name' => $f->name]),
        $p->bestFriend->select(fn($b) => ['hobby' => $b->hobby]),
    ]),
    'subselect-one' => fn() => Person::select(fn($p) => $p->friends->select(fn($f) => ['name' => $f->name, 'hobby' => $f->hobby]))
        ->where(fn($p) => $p->equals(entity('p1')))
        ->one(),
    'minus-chain' => fn() => Person::select(fn($p) => $p->name)->minus(Employee::class)->minus(fn($p) => $p->hobby->equals('Chess')),
    'minus-mixed' => fn() => Person::select(fn($p) => $p->name)->minus(fn($p) => [$p->hobby, $p->bestFriend->name]),
    'computed-named' => fn() => Person::select(fn($p) => ['nameLen' => $p->name->strlen()]),
    'computed-nested' => fn() => Person::select(fn($p) => $p->bestFriend->name->ucase()),
    'computed-in-list' => fn() => Person::select(fn($p) => [$p->name, $p->name->strlen()]),
    'named-where-computed' => fn() => Person::select(fn($p) => ['name' => $p->name])->where(fn($p) => $p->name->strlen()->gt(5)),
    'named-where-arithmetic' => fn() => Person::select(fn($p) => ['name' => $p->name])->where(fn($p) => $p->name->strlen()->plus(10)->lt(100)),
    'named-where-range' => fn() => Person::select(fn($p) => ['name' => $p->name])
        ->where(fn($p) => $p->name->strlen()->gt(5)->and($p->name->strlen()->lt(20))),
    'named-where-mixed' => fn() => Person::select(fn($p) => ['name' => $p->name])
        ->where(fn($p) => $p->name->equals('Bob')->and($p->name->strlen()->gt(3))),
    'named-where-nested' => fn() => Person::select(fn($p) => ['name' => $p->name])->where(fn($p) => $p->bestFriend->name->strlen()->gt(3)),
    'computed-field-and-where' => fn() => Person::select(fn($p) => ['name' => $p->name, 'nameLen' => $p->name->strlen()])
        ->where(fn($p) => $p->name->strlen()->gt(2)),
    'report' => fn() => Article::select(fn($a) => [
        'title' => $a->title,
        'words' => $a->wordCount,
        'long' => $a->wordCount->gt(1000),
        'author' => $a->author->select(fn($p) => ['name' => $p->name, 'friends' => $p->friends->size()]),
        'sections' => $a->sections
            ->where(fn($s) => $s->position->gt(0))
            ->select(fn($s) => [$s->heading, $s->subsections->select(fn($p) => $p->heading)])
            ->orderBy(fn($p) => $p->position)
            ->limit(20),
        'topics' => $a->topics->as(Topic::class)->select(fn($p) => $p->name),
        'keywords' => $a->keywords,
        'best' => $a->rating->max(),
    ])
        ->where(fn($p) => $p->status->oneOf([Status::Draft, Status::Published]))
        ->where(fn($p) => $p->author->name->equals('Moa'))
        ->where(fn($a) => $a->title->contains('delta'))
        ->minus(fn($a) => $a->published->equals(false))
        ->orderBy(fn($a) => [$a->publishedOn, $a->title->lcase()], 'DESC')
        ->limit(10)
        ->offset(20)
        ->from('urn:graph:a', 'urn:graph:b'),
];
