<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'onwards' => fn() => Person::select(fn($p) => [$p->friends->sharedAs('mate')->name, $p->bestFriend->sharedAs('mate')]),
    'subject' => fn() => Person::select(fn($p) => [$p->sharedAs('me'), $p->name]),
    'empty-name' => fn() => Person::select(fn($p) => [$p->hobby->sharedAs('')]),
    'matches-unnamed' => fn() => Person::select(fn($p) => [$p->hobby, $p->hobby->sharedWith($p->bestFriend->hobby)]),
    'count' => fn() => Person::select(fn($p) => [$p->bestFriend->hobby->sharedAs('hobby'), $p->hobby->sharedAs('hobby')])->toCount(),
    'exists' => fn() => Person::select(fn($p) => [$p->bestFriend->hobby->sharedAs('hobby'), $p->hobby->sharedAs('hobby')])->toAsk(),
];
