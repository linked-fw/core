<?php

declare(strict_types=1);

use Linked\Query\Expr;
use Linked\Query\QueryContext;

use function Linked\Tests\Corpus\entity;
use function Linked\Tests\Corpus\field;

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\FieldNotes\Entry;
use Linked\Tests\Fixtures\FieldNotes\PressReleaseShape;
use Linked\Tests\Fixtures\FieldNotes\Section;
use Linked\Tests\Fixtures\People\Metric;
use Linked\Tests\Fixtures\People\Person;

return [
    'missing-required' => fn() => Section::create(['position' => 1]),
    'nested-required' => fn() => Article::create(['code' => 'NL-1', 'title' => 'x', 'sections' => [['position' => 1]]]),
    'null-required' => fn() => Section::update(['heading' => null])->for(entity('s1')),
    'too-many' => fn() => Person::create(['name' => ['a', 'b']]),
    'disallowed' => fn() => PressReleaseShape::update(['legacyId' => 'x'])->for(entity('r1')),
    'literal-for-relation' => fn() => Person::create(['bestFriend' => 'Moa']),
    'node-for-literal' => fn() => Person::create(['name' => entity('p1')]),
    'string-for-integer' => fn() => Metric::create(['count' => '1']),
    'fraction-for-integer' => fn() => Metric::create(['count' => 1.5]),
    'fraction-for-long' => fn() => Metric::create(['views' => 1.5]),
    'string-for-date' => fn() => Person::create(['birthDate' => '2020-01-01']),
    'string-for-boolean' => fn() => Person::create(['isRealPerson' => 'true']),
    'number-for-string' => fn() => Article::update(['title' => 1])->for(entity('a1')),
    'nan' => fn() => Metric::create(['score' => NAN]),
    'infinity' => fn() => Metric::create(['rating' => INF]),
    'bad-time' => fn() => Article::update(['embargo' => '25:00:00'])->for(entity('a1')),
    'min-inclusive' => fn() => Article::update(['rating' => -1])->for(entity('a1')),
    'max-inclusive' => fn() => Article::update(['rating' => 5.1])->for(entity('a1')),
    'min-exclusive' => fn() => Article::update(['wordCount' => 0])->for(entity('a1')),
    'max-exclusive' => fn() => Article::update(['wordCount' => 1_000_000])->for(entity('a1')),
    'min-length' => fn() => Article::update(['title' => ''])->for(entity('a1')),
    'max-length' => fn() => PressReleaseShape::update(['title' => str_repeat('x', 81)])->for(entity('r1')),
    'pattern' => fn() => Entry::update(['code' => 'NL12'])->for(entity('e1')),
    'in' => fn() => Article::update(['status' => 'lost'])->for(entity('a1')),
    'in-node' => fn() => Article::update(['license' => field('GPL')])->for(entity('a1')),
    'added-value' => fn() => Person::update(['nickNames' => ['add' => [entity('p1')]]])->for(entity('p1')),
    'deep' => function () {
        $person = ['isRealPerson' => 'true'];
        for ($level = 0; $level < 11; ++$level) {
            $person = ['bestFriend' => $person];
        }

        return Person::create($person);
    },
    'disallowed-computed' => fn() => PressReleaseShape::update(['legacyId' => Expr::now()])->for(entity('r1')),
    'disallowed-context' => fn() => PressReleaseShape::update(['legacyId' => QueryContext::get('user')])->for(entity('r1')),
];
