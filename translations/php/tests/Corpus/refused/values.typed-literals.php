<?php

declare(strict_types=1);

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\FieldNotes\Booking;
use Linked\Tests\Fixtures\FieldNotes\Field;
use Linked\TypedLiteral;

return [
    'no-datatype' => fn() => Booking::select(fn($b) => $b->name)->where(fn($b) => $b->code->equals(new TypedLiteral('A-1', ''))),
    'other-datatype' => fn() => Article::update(['title' => new TypedLiteral('A-1', Field::code)])->for(entity('a1')),
];
