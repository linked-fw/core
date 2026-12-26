<?php

declare(strict_types=1);

use Linked\Query\Expr;
use Linked\Query\QueryContext;
use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\FieldNotes\Booking;
use Linked\Tests\Fixtures\People\Dog;
use Linked\Tests\Fixtures\People\Metric;
use Linked\Tests\Fixtures\People\Person;

use function PHPStan\Testing\assertType;

// The query knows its shape.
assertType('Linked\Query\Select<Linked\Tests\Fixtures\People\Person, list<Linked\Result\Row<Linked\Tests\Fixtures\People\Person>>>', Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->equals('Moa'))->orderBy(fn($p) => $p->name)->limit(1));
assertType('Linked\Query\Create<Linked\Tests\Fixtures\People\Person, Linked\Result\Row<Linked\Tests\Fixtures\People\Person>>', Person::create(['name' => 'Moa']));
assertType('Linked\Query\Update<Linked\Tests\Fixtures\People\Person, Linked\Result\Row<Linked\Tests\Fixtures\People\Person>|null>', Person::update(['name' => 'Moa'])->forAll());

Person::select(function ($p) {
    assertType('Linked\Query\One<Linked\Tests\Fixtures\People\Person>', $p);

    // One node or many, and what one of them is.
    assertType('Linked\Query\One<Linked\Tests\Fixtures\People\Person>', $p->bestFriend);
    assertType('Linked\Query\Many<Linked\Tests\Fixtures\People\Person>', $p->friends);
    assertType('Linked\Query\Many<Linked\Tests\Fixtures\People\Person>', $p->friends->bestFriend);
    assertType('Linked\Query\Many<Linked\Tests\Fixtures\People\Pet>', $p->pets);
    assertType('Linked\Query\Many<Linked\Tests\Fixtures\People\Dog>', $p->pets->as(Dog::class));
    assertType('Linked\Query\Many<Linked\Shape>', $p->type());

    // Each datatype has its own methods.
    assertType('Linked\Query\DateExpression', $p->birthDate);
    assertType('Linked\Query\NumberExpression', $p->birthDate->year());
    assertType('Linked\Query\BooleanExpression', $p->isRealPerson);
    assertType('Linked\Query\NumberExpression', $p->firstPet->as(Dog::class)->guardDogLevel);
    assertType('Linked\Query\NumberExpression', $p->friends->size());
    assertType('Linked\Query\QuantifierCondition', $p->friends->some(fn($f) => $f->name->equals('Moa')));

    $p->friends->select(function ($f) {
        assertType('Linked\Query\One<Linked\Tests\Fixtures\People\Person>', $f);

        return $f->name;
    });
    $p->friends->where(function ($f) {
        assertType('Linked\Query\One<Linked\Tests\Fixtures\People\Person>', $f);

        return $f->name->isDefined();
    });

    return $p->name;
});

Article::select(function ($a) {
    assertType('Linked\Query\StringExpression', $a->title);
    assertType('Linked\Query\StringExpression', $a->code);
    assertType('Linked\Query\ListValue', $a->keywords);
    assertType('Linked\Query\One<Linked\Tests\Fixtures\People\Person>', $a->author);
    assertType('Linked\Query\Many<Linked\Shape>', $a->topics);

    return $a->title;
});

// A literal with a datatype of its own, and one that an extension has a class for.
Booking::select(function ($b) {
    assertType('Linked\Query\TypedExpression', $b->code);
    assertType('Linked\Query\TypedExpression', $b->code->min());
    assertType('Linked\Tests\Fixtures\FieldNotes\SpanExpression', $b->during);
    assertType('Linked\Query\NumberExpression', $b->during->measure());
    assertType('Linked\Tests\Fixtures\FieldNotes\SpanSet', $b->breaks);

    return $b->name;
});

Metric::select(function ($m) {
    assertType('Linked\Query\LiteralSet<float|int, Linked\Query\NumberExpression>', $m->scores);
    assertType('Linked\Query\NumberExpression', $m->scores->max());

    return ['n' => Expr::count()];
});

assertType('Linked\Query\ContextNode<Linked\Tests\Fixtures\People\Person>', QueryContext::get('user', Person::class));
assertType('Linked\Query\DateExpression', QueryContext::get('user', Person::class)->birthDate);
assertType('Linked\Query\ContextNodes<Linked\Tests\Fixtures\People\Person>', QueryContext::get('user', Person::class)->friends);
assertType('Linked\Query\ContextLiterals', QueryContext::get('user', Person::class)->nickNames);
assertType('1', QueryContext::with('user', 'urn:a', Person::class, fn() => 1));
