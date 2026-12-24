<?php

declare(strict_types=1);

use Linked\Clear;
use Linked\Node;
use Linked\Query\Update;

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\FieldNotes\Status;
use Linked\Tests\Fixtures\People\Person;

return [
    'one' => fn() => Person::update(['hobby' => 'Chess'])->for(entity('p1')),
    'string-id' => fn() => Person::update(['hobby' => 'Chess'])->for('https://data.example.org/p1'),
    'prefixed-id' => fn() => Person::update(['hobby' => 'Chess'])->for('ex:p1'),
    'blank-id' => fn() => Person::update(['hobby' => 'Chess'])->for('_:b1'),
    'plain-id' => fn() => Person::update(['hobby' => 'Chess'])->for('p1'),
    'several' => fn() => Person::update(['hobby' => 'Chess', 'name' => 'Moa', 'isRealPerson' => false])->for(entity('p1')),
    'unset-undefined' => fn() => Person::update(['hobby' => Clear::EvenIfRequired])->for(entity('p1')),
    'unset-null' => fn() => Person::update(['hobby' => null])->for(entity('p1')),
    'unset-set' => fn() => Person::update(['friends' => null])->for(entity('p1')),
    'replace-set' => fn() => Person::update(['friends' => [entity('p2')]])->for(entity('p1')),
    'replace-empty' => fn() => Person::update(['friends' => []])->for(entity('p1')),
    'replace-literals' => fn() => Person::update(['nickNames' => ['Mo', 'M']])->for(entity('p1')),
    'nested' => fn() => Person::update(['bestFriend' => ['name' => 'Bestie']])->for(entity('p1')),
    'nested-id' => fn() => Person::update(['bestFriend' => ['id' => 'https://data.example.org/bestie', 'name' => 'Bestie']])->for(entity('p1')),
    'reference' => fn() => Person::update(['bestFriend' => entity('p2')])->for(entity('p1')),
    'prefixed-references' => fn() => Person::update([
        'bestFriend' => new Node('ex:p2'),
        'friends' => ['add' => [new Node('ex:p3')], 'remove' => [new Node('ex:p4')]],
    ])->for(new Node('ex:p1')),
    'date' => fn() => Person::update(['birthDate' => new DateTimeImmutable('2020-01-01 UTC')])->for(entity('p1')),
    'nothing' => fn() => Person::update([])->for(entity('p1')),
    'partial' => fn() => Article::update(['status' => Status::Published])->for(entity('a1')),
    'builder' => fn() => Update::of(Person::class)->for(entity('p1'))->set(['hobby' => 'Chess']),
    // A second target is refused, so this is the query that results.
    'last-target-wins' => fn() => Person::update(['hobby' => 'Chess'])->for(entity('p2')),
];
