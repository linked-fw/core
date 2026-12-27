<?php

declare(strict_types=1);

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\FieldNotes\Booking;
use Linked\Tests\Fixtures\FieldNotes\Field;
use Linked\Tests\Fixtures\FieldNotes\Topic;
use Linked\TypedLiteral;

return [
    'equals' => fn() => Topic::select(fn($t) => $t->name)->where(fn($t) => $t->name->equals(new TypedLiteral('A-1', Field::code))),
    'not-equals' => fn() => Topic::select(fn($t) => $t->name)->where(fn($t) => $t->name->notEquals(new TypedLiteral('A-1', Field::code))),
    'one-of' => fn() => Topic::select(fn($t) => $t->name)->where(fn($t) => $t->name->oneOf([new TypedLiteral('A-1', Field::code), 'x'])),
    'argument' => fn() => Topic::select(fn($t) => ['x' => $t->name->defaultTo(new TypedLiteral('A-1', Field::code))]),
    'empty' => fn() => Booking::select(fn($b) => $b->name)->where(fn($b) => $b->code->equals(new TypedLiteral('', Field::code))),
    'create' => fn() => Booking::create(['name' => 'Hall', 'code' => new TypedLiteral('A-1', Field::code)]),
    'create-with-id' => fn() => Booking::create(['code' => new TypedLiteral('A-1', Field::code)])->withId(entity('b2')),
    'fields' => fn() => Booking::select(fn($b) => [$b->name, $b->code]),
    'update' => fn() => Booking::update(['code' => new TypedLiteral('A-1', Field::code)])->for(entity('b1')),
    'list' => fn() => Article::update(['keywords' => [new TypedLiteral('A-1', Field::code), 'b']])->for(entity('a1')),
];
