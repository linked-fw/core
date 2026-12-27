<?php

declare(strict_types=1);

use Linked\Query\Expr;
use Linked\Query\QueryContext;

use function Linked\Tests\Corpus\entity;
use function Linked\Tests\Corpus\field;

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\FieldNotes\Notice;
use Linked\Tests\Fixtures\People\Dog;
use Linked\Tests\Fixtures\People\Employee;
use Linked\Tests\Fixtures\People\Person;

return [
    'count' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])->groupBy('hobby'),
    'nobody' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])->forAll([])->groupBy('hobby'),
    'two-keys' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'real' => $p->isRealPerson, 'n' => Expr::count()])->groupBy('real', 'hobby'),
    'key-only' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby])->groupBy('hobby'),
    'relation-key' => fn() => Person::select(fn($p) => ['friend' => $p->bestFriend, 'n' => Expr::count()])->groupBy('friend'),
    'nested-key' => fn() => Person::select(fn($p) => ['hobby' => $p->bestFriend->hobby, 'n' => Expr::count()])->groupBy('hobby'),
    'set-key' => fn() => Person::select(fn($p) => ['nick' => $p->nickNames, 'n' => Expr::count()])->groupBy('nick'),
    'subject-key' => fn() => Person::select(fn($p) => ['person' => $p, 'n' => $p->friends->size()])->groupBy('person'),
    'type-key' => fn() => Person::select(fn($p) => ['kind' => $p->type(), 'n' => Expr::count()])->groupBy('kind'),
    'cast-key' => fn() => Person::select(fn($p) => ['level' => $p->firstPet->as(Dog::class)->guardDogLevel, 'n' => Expr::count()])->groupBy('level'),
    'count-distinct' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'names' => $p->name->countDistinct()])->groupBy('hobby'),
    'size' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'friends' => $p->friends->size()])->groupBy('hobby'),
    'min-max' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'first' => $p->birthDate->min(), 'last' => $p->birthDate->max()])->groupBy('hobby'),
    'max' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'last' => $p->birthDate->max()])->groupBy('hobby'),
    'arithmetic' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()->plus(1)->times(2)])->groupBy('hobby'),
    'having' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])->groupBy('hobby')->having('n', fn($n) => $n->gt(1)),
    'having-key' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])->groupBy('hobby')->having('hobby', fn($hobby) => $hobby->notEquals('Chess')),
    'having-size' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'f' => $p->friends->size()])->groupBy('hobby')->having('f', fn($f) => $f->gte(2)),
    'having-two' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])
        ->groupBy('hobby')
        ->having('n', fn($n) => $n->gt(1))
        ->having('hobby', fn($hobby) => $hobby->equals('Chess')),
    'having-or' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])
        ->groupBy('hobby')
        ->having('n', fn($n) => $n->gt(10)->or($n->equals(1))),
    'having-names' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])
        ->groupBy('hobby')
        ->having('n', fn($n) => $n->gt(1)
            ->and($n->gte(2))
            ->and($n->lt(9))
            ->and($n->lte(8))
            ->and($n->notEquals(5))
            ->and($n->equals(6))
            ->and($n->lt(7))
            ->and($n->lte(7))),
    'having-date' => fn() => Person::select(fn($p) => ['friend' => $p->bestFriend, 'last' => $p->birthDate->max()])
        ->groupBy('friend')
        ->having('last', fn($last) => $last->gt(new DateTimeImmutable('2000-01-01 UTC'))),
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
        ->having('n', fn($n) => $n->gt(1))
        ->orderBy('n', 'DESC')
        ->limit(10)
        ->offset(5),
    'everything-max' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'last' => $p->birthDate->max()])
        ->where(fn($p) => $p->name->isDefined())
        ->groupBy('hobby')
        ->having('last', fn($last) => $last->lt(new DateTimeImmutable('2020-01-01 UTC')))
        ->orderBy('last')
        ->limit(10),
    'having-relation' => fn() => Person::select(fn($x) => ['friend' => $x->bestFriend, 'n' => Expr::count()])->groupBy('friend')->having('friend', fn($f) => $f->equals(entity('p2'))),
    'having-set' => fn() => Person::select(fn($x) => ['friend' => $x->friends, 'n' => Expr::count()])->groupBy('friend')->having('friend', fn($f) => $f->equals(entity('p2'))),
    'having-literals' => fn() => Person::select(fn($x) => ['nick' => $x->nickNames, 'n' => Expr::count()])->groupBy('nick')->having('nick', fn($nick) => $nick->notEquals('Sem')),
    'having-type' => fn() => Person::select(fn($x) => ['kind' => $x->type(), 'n' => Expr::count()])->groupBy('kind')->having('kind', fn($k) => $k->equals(field('Person'))),
    'having-class-relation' => fn() => Article::select(fn($x) => ['topic' => $x->topics, 'n' => Expr::count()])->groupBy('topic')->having('topic', fn($t) => $t->equals(field('Birds'))),
    'having-subject' => fn() => Person::select(fn($p) => ['person' => $p, 'n' => $p->friends->size()])->groupBy('person')->having('person', fn($p) => $p->equals(entity('p1'))),
    'having-cast' => fn() => Person::select(fn($x) => ['level' => $x->firstPet->as(Dog::class)->guardDogLevel, 'n' => Expr::count()])->groupBy('level')->having('level', fn($level) => $level->gt(1)),
    'having-literal-or-node' => fn() => Notice::select(fn($x) => ['about' => $x->about, 'n' => Expr::count()])->groupBy('about')->having('about', fn($about) => $about->equals('x')),
    'context' => fn() => Person::select(fn($p) => ['hobby' => $p->hobby, 'n' => Expr::count()])->where(fn($p) => $p->bestFriend->equals(QueryContext::get('user')))->groupBy('hobby'),
    'missing-values' => fn() => Person::select(fn($p) => [
        'real' => $p->isRealPerson,
        'n' => Expr::count(),
        'first' => $p->birthDate->min(),
        'last' => $p->birthDate->max(),
        'hobbies' => $p->hobby->countDistinct(),
        'nicks' => $p->nickNames->size(),
    ])->groupBy('real'),
    'two-paths' => fn() => Person::select(fn($p) => [
        'kind' => $p->type(),
        'n' => Expr::count(),
        'friends' => $p->friends->size(),
        'nicks' => $p->nickNames->size(),
        'hobbies' => $p->hobby->countDistinct(),
        'last' => $p->birthDate->max(),
    ])->groupBy('kind'),
    'having-missing' => fn() => Person::select(fn($p) => ['real' => $p->isRealPerson, 'last' => $p->birthDate->max()])->groupBy('real')
        ->having('last', fn($last) => $last->gt(new DateTimeImmutable('1980-01-01 UTC'))),
    'having-missing-not' => fn() => Person::select(fn($p) => ['real' => $p->isRealPerson, 'last' => $p->birthDate->max()])->groupBy('real')
        ->having('last', fn($last) => $last->gt(new DateTimeImmutable('1987-01-01 UTC'))->not()),
    'order-missing' => fn() => Person::select(fn($p) => ['real' => $p->isRealPerson, 'last' => $p->birthDate->max()])->groupBy('real')->orderBy('last'),
    'order-missing-descending' => fn() => Person::select(fn($p) => ['real' => $p->isRealPerson, 'last' => $p->birthDate->max()])->groupBy('real')->orderBy('last', 'DESC'),
];
