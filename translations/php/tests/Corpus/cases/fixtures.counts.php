<?php

declare(strict_types=1);

use Linked\Query\QueryContext;

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\People\Employee;
use Linked\Tests\Fixtures\People\Person;

return [
    'count-all' => fn() => Person::count(...),
    'count-where' => fn() => Person::select()->where(fn($p) => $p->name->equals('Semmy'))->toCount(),
    'count-by-id' => fn() => Person::select()->for(entity('p1'))->toCount(),
    'count-minus' => fn() => Person::select()->minus(Employee::class)->count(...),
    'count-normalised' => fn() => Person::select(fn($p) => [$p->name, $p->friends->name])
        ->orderBy(fn($p) => $p->name)
        ->where(fn($p) => $p->name->equals('Semmy'))
        ->count(...),
    'count-paginated' => fn() => Person::select(fn($p) => $p->friends->name)
        ->where(fn($p) => $p->name->equals('Semmy'))
        ->offset(10)
        ->limit(50)
        ->toCount(),
    'count-by-subjects' => fn() => Person::select()->forAll([entity('p1'), entity('p2')])->toCount(),
    'count-by-context-subject' => function () {
        QueryContext::set('user', entity('p3'));

        return Person::select()->for(QueryContext::get('user'))->toCount();
    },
    'count-multi-valued-where' => fn() => Person::select()->where(fn($p) => $p->nickNames->equals('Sem'))->toCount(),
];
