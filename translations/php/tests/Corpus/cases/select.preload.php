<?php

declare(strict_types=1);

use Linked\Query\FieldSet;
use Linked\Query\Select;
use Linked\Tests\Fixtures\People\Person;
use Linked\Tests\Fixtures\People\PersonCard;

return [
    'field' => fn() => Person::select(fn($p) => [$p->hobby, $p->bestFriend->preloadFor(PersonCard::class)]),
    'field-set' => fn() => Person::select(fn($p) => $p->friends->preloadFor(PersonCard::class)),
    'fieldset-component' => fn() => Person::select(fn($p) => $p->bestFriend->preloadFor(FieldSet::for(Person::class, ['name', 'hobby']))),
    'field-min' => fn() => Person::select(fn($p) => $p->bestFriend->preloadFor(Person::select(fn($q) => ['first' => $q->nickNames->min()]))),
    'builder' => fn() => Select::of(Person::class)->select(fn($p) => [$p->name])->preload('bestFriend', PersonCard::class),
    'builder-two' => fn() => Select::of(Person::class)
        ->preload('friends', PersonCard::class)
        ->preload('bestFriend', PersonCard::class)
        ->select(fn($p) => $p->name),
    'builder-alone' => fn() => Select::of(Person::class)->preload('bestFriend', PersonCard::class),
    'filtered' => fn() => Person::select(fn($p) => $p->friends->where(fn($f) => $f->hobby->equals('Chess'))->preloadFor(PersonCard::class)),
];
