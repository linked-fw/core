<?php

declare(strict_types=1);

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\FieldNotes\Article;

return [
    'not-a-list' => fn() => Article::update(['keywords' => 'a'])->for(entity('a1')),
    'add' => fn() => Article::update(['keywords' => ['add' => ['a']]])->for(entity('a1')),
    'node-in-literals' => fn() => Article::update(['keywords' => [entity('p1')]])->for(entity('a1')),
    'literal-in-nodes' => fn() => Article::update(['contributors' => ['p1']])->for(entity('a1')),
];
