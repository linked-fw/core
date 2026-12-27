<?php

declare(strict_types=1);

use Linked\Clear;

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\FieldNotes\Entry;
use Linked\Tests\Fixtures\FieldNotes\Section;

return [
    'nested-required-update' => fn() => Article::update(['sections' => [['position' => 1]]])->for(entity('a1')),
    'bounds' => fn() => Article::update(['rating' => 5, 'wordCount' => 1])->for(entity('a1')),
    'pattern-flags' => fn() => Entry::update(['code' => 'nl-12'])->for(entity('e1')),
    'deactivated' => fn() => Article::update(['remarks' => [entity('p1')]])->for(entity('a1')),
    'undefined-required' => fn() => Section::update(['heading' => Clear::EvenIfRequired])->for(entity('s1')),
    'undefined-required-create' => fn() => Section::create(['heading' => Clear::EvenIfRequired, 'position' => 1]),
    'mixed-kind' => fn() => Article::update(['sources' => ['x', entity('p1')]])->for(entity('a1')),
    'equals-not-checked' => fn() => Article::update([
        'publishedOn' => new DateTimeImmutable('2024-01-02 UTC'),
        'updatedAt' => new DateTimeImmutable('2024-01-01 UTC'),
    ])->for(entity('a1')),
];
