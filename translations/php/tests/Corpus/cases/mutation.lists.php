<?php

declare(strict_types=1);

use Linked\RdfList;

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\FieldNotes\Article;

return [
    'literals' => fn() => Article::update(['keywords' => ['b', 'a', 'b']])->for(entity('a1')),
    'nodes' => fn() => Article::update(['contributors' => [entity('p2'), entity('p1')]])->for(entity('a1')),
    'mixed' => fn() => Article::update(['references' => ['Atlas', entity('p1')]])->for(entity('a1')),
    'numbers' => fn() => Article::update(['references' => [1, 2.5, true]])->for(entity('a1')),
    'empty' => fn() => Article::update(['keywords' => []])->for(entity('a1')),
    'unset' => fn() => Article::update(['keywords' => null])->for(entity('a1')),
    'chain' => fn() => Article::update(['extra' => RdfList::of(['a', entity('p1')])])->for(entity('a1')),
    'chain-base' => fn() => Article::update(['extra' => RdfList::of(['a', 'b'], base: 'https://data.example.org/list')])->for(entity('a1')),
    'chain-empty' => fn() => Article::update(['extra' => RdfList::of([])])->for(entity('a1')),
    'date-member' => fn() => Article::update(['references' => [new DateTimeImmutable('2020-01-01 UTC')]])->for(entity('a1')),
];
