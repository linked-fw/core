<?php

declare(strict_types=1);

use Linked\Query\Expr;
use Linked\Query\GroupNode;
use Linked\Query\NumberExpression;

use function Linked\Tests\Corpus\entity;
use function Linked\Tests\Corpus\field;

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\FieldNotes\Notice;
use Linked\Tests\Fixtures\People\Dog;
use Linked\Tests\Fixtures\People\Employee;
use Linked\Tests\Fixtures\People\Person;

return [
    'count' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])->groupBy('hobby'),
    'two-keys' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'real' => $p->isRealPerson, 'n' => Expr::count()])->groupBy('real', 'hobby'),
    'key-only' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby])->groupBy('hobby'),
    'relation-key' => fn() => Person::select(fn($p) => ['friend' => $p->bestFriend, 'n' => Expr::count()])->groupBy('friend'),
    'nested-key' => fn() => Person::select(fn($p) => ['hobby' => $p->bestFriend->hobby, 'n' => Expr::count()])->groupBy('hobby'),
    'set-key' => fn() => Person::select(fn($p) => ['nick' => $p->nickNames, 'n' => Expr::count()])->groupBy('nick'),
    'subject-key' => fn() => Person::select(fn($p) => ['person' => $p, 'n' => $p->friends->count()])->groupBy('person'),
    'type-key' => fn() => Person::select(fn($p) => ['kind' => $p->types(), 'n' => Expr::count()])->groupBy('kind'),
    'cast-key' => fn() => Person::select(fn($p) => ['level' => $p->firstPet->as(Dog::class)->guardDogLevel, 'n' => Expr::count()])->groupBy('level'),
    'count-distinct' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'names' => $p->name->countDistinct()])->groupBy('hobby'),
    'size' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'friends' => $p->friends->count()])->groupBy('hobby'),
    'min-max' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'first' => $p->birthDate->min(), 'last' => $p->birthDate->max()])->groupBy('hobby'),
    'max' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'last' => $p->birthDate->max()])->groupBy('hobby'),
    'arithmetic' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()->plus(1)->times(2)])->groupBy('hobby'),
    'having' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])->groupBy('hobby')->having('n', '>', 1),
    'having-key' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])->groupBy('hobby')->having('hobby', '!=', 'Chess'),
    'having-size' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'f' => $p->friends->count()])->groupBy('hobby')->having('f', '>=', 2),
    'having-two' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])
        ->groupBy('hobby')
        ->having('n', '>', 1)
        ->having('hobby', 'Chess'),
    'having-or' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])
        ->groupBy('hobby')
        ->having('n', fn(NumberExpression $n) => $n->gt(10)->or($n->equals(1))),
    'having-names' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])
        ->groupBy('hobby')
        ->having('n', fn(NumberExpression $n) => $n->gt(1)
            ->and($n->gte(2))
            ->and($n->lt(9))
            ->and($n->lte(8))
            ->and($n->notEquals(5))
            ->and($n->equals(6))
            ->and($n->lt(7))
            ->and($n->lte(7))),
    'having-date' => fn() => Person::select(fn($p) => ['friend' => $p->bestFriend, 'last' => $p->birthDate->max()])
        ->groupBy('friend')
        ->having('last', '>', new DateTimeImmutable('2000-01-01 UTC')),
    'order' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])->groupBy('hobby')->orderBy('n', 'DESC'),
    'order-list' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])->groupBy('hobby')->orderBy(['n', 'hobby']),
    'paging' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])->groupBy('hobby')->limit(10)->offset(20),
    'where' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])
        ->where(fn($p) => $p->name->isDefined())
        ->groupBy('hobby'),
    'graphs' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])->groupBy('hobby')->from('urn:graph:a'),
    'subjects' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])
        ->forAll([entity('p1'), entity('p2')])
        ->groupBy('hobby'),
    'everything' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])
        ->where(fn($p) => $p->name->isDefined())
        ->minus(Employee::class)
        ->from('urn:graph:a')
        ->groupBy('hobby')
        ->having('n', '>', 1)
        ->orderBy('n', 'DESC')
        ->limit(10)
        ->offset(5),
    'everything-max' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'last' => $p->birthDate->max()])
        ->where(fn($p) => $p->name->isDefined())
        ->groupBy('hobby')
        ->having('last', '<', new DateTimeImmutable('2020-01-01 UTC'))
        ->orderBy('last')
        ->limit(10),
    'having-relation' => fn() => Person::select(fn($x) => ['friend' => $x->bestFriend, 'n' => Expr::count()])->groupBy('friend')->having('friend', fn(GroupNode $f) => $f->equals(entity('p2'))),
    'having-set' => fn() => Person::select(fn($x) => ['friend' => $x->friends, 'n' => Expr::count()])->groupBy('friend')->having('friend', fn(GroupNode $f) => $f->equals(entity('p2'))),
    'having-literals' => fn() => Person::select(fn($x) => ['nick' => $x->nickNames, 'n' => Expr::count()])->groupBy('nick')->having('nick', '!=', 'Sem'),
    'having-type' => fn() => Person::select(fn($x) => ['kind' => $x->types(), 'n' => Expr::count()])->groupBy('kind')->having('kind', fn(GroupNode $k) => $k->equals(field('Person'))),
    'having-class-relation' => fn() => Article::select(fn($x) => ['topic' => $x->topics, 'n' => Expr::count()])->groupBy('topic')->having('topic', fn(GroupNode $t) => $t->equals(field('Birds'))),
    'having-subject' => fn() => Person::select(fn($p) => ['person' => $p, 'n' => $p->friends->count()])->groupBy('person')->having('person', fn(GroupNode $p) => $p->equals(entity('p1'))),
    'having-cast' => fn() => Person::select(fn($x) => ['level' => $x->firstPet->as(Dog::class)->guardDogLevel, 'n' => Expr::count()])->groupBy('level')->having('level', '>', 1),
    'having-literal-or-node' => fn() => Notice::select(fn($x) => ['about' => $x->about, 'n' => Expr::count()])->groupBy('about')->having('about', '=', 'x'),
];
