<?php

declare(strict_types=1);

use Linked\Node;
use Linked\Query\Delete;
use Linked\Query\Expr;
use Linked\Query\FieldSet;
use Linked\Query\QueryContext;
use Linked\Query\Select;

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\People\Dog;
use Linked\Tests\Fixtures\People\Employee;
use Linked\Tests\Fixtures\People\Person;
use Linked\Tests\Fixtures\People\PersonNameCard;

return [
    // Selecting
    'select-name' => fn() => Person::select(fn($p) => $p->name),
    'select-friends' => fn() => Person::select(fn($p) => $p->friends),
    'select-birth-date' => fn() => Person::select(fn($p) => $p->birthDate),
    'select-is-real-person' => fn() => Person::select(fn($p) => $p->isRealPerson),
    'select-by-id' => fn() => Person::select(fn($p) => $p->name)->for(entity('p1')),
    'select-by-id-reference' => fn() => Person::select(fn($p) => $p->name)->for('linked://tmp/entities/p1'),
    'select-non-existing' => fn() => Person::select(fn($p) => $p->name)->for(new Node('https://does.not/exist')),
    'select-undefined-only' => fn() => Person::select(fn($p) => [$p->hobby, $p->bestFriend])->for(entity('p3')),
    'select-friends-name' => fn() => Person::select(fn($p) => $p->friends->name),
    'select-nested-friends-name' => fn() => Person::select(fn($p) => $p->friends->friends->name),
    'select-multiple-paths' => fn() => Person::select(fn($p) => [$p->name, $p->friends, $p->bestFriend->name]),
    'select-best-friend-name' => fn() => Person::select(fn($p) => $p->bestFriend->name),
    'select-best-friend-only' => fn() => Person::select(fn($p) => $p->bestFriend),
    'select-deep-nested' => fn() => Person::select(fn($p) => $p->friends->bestFriend->bestFriend->name),
    'select-all-properties' => fn() => Person::selectAll(),
    'select-all' => fn() => Person::select(),
    'select-all-employee-properties' => fn() => Employee::selectAll(),
    'select-non-existing-multiple' => fn() => Person::select(fn($p) => [$p->bestFriend, $p->friends]),
    'select-duplicate-paths' => fn() => Person::select(fn($p) => [
        $p->bestFriend->name,
        $p->bestFriend->hobby,
        $p->bestFriend->isRealPerson,
    ]),
    'nested-object-property' => fn() => Person::select(fn($p) => $p->friends->bestFriend),
    'nested-object-property-single' => fn() => Person::select(fn($p) => $p->friends->bestFriend),
    'select-shape-set-as' => fn() => Person::select(fn($p) => $p->pets->as(Dog::class)->guardDogLevel),
    'select-shape-as' => fn() => Person::select(fn($p) => $p->firstPet->as(Dog::class)->guardDogLevel),
    'custom-result-equals-boolean' => fn() => Person::select(fn($p) => ['isBestFriend' => $p->bestFriend->equals(entity('p3'))]),
    'custom-result-num-friends' => fn() => Person::select(fn($p) => ['numFriends' => $p->friends->size()]),

    // Filters inside a selection
    'where-friends-name-equals' => fn() => Person::select(fn($p) => $p->friends->where(fn($f) => $f->name->equals('Moa'))),
    'where-friends-name-equals-chained' => fn() => Person::select(fn($p) => $p->friends->where(fn($f) => $f->name->equals('Moa'))->name),
    'where-hobby-equals' => fn() => Person::select(fn($p) => $p->hobby->where(fn($hobby) => $hobby->equals('Jogging'))),
    'where-and' => fn() => Person::select(
        fn($p) => $p->friends->where(fn($f) => $f->name->equals('Moa')->and($f->hobby->equals('Jogging'))),
    ),
    'where-or' => fn() => Person::select(
        fn($p) => $p->friends->where(fn($f) => $f->name->equals('Jinx')->or($f->hobby->equals('Jogging'))),
    ),
    'where-and-or-and' => fn() => Person::select(
        fn($p) => $p->friends->where(
            fn($f) => $f->name->equals('Jinx')->or($f->hobby->equals('Jogging'))->and($f->name->equals('Moa')),
        ),
    ),
    'where-and-or-and-nested' => fn() => Person::select(
        fn($p) => $p->friends->where(
            fn($f) => $f->name->equals('Jinx')->or($f->hobby->equals('Jogging')->and($f->name->equals('Moa'))),
        ),
    ),

    // Conditions
    'where-best-friend-equals' => fn() => Person::select()->where(fn($p) => $p->bestFriend->equals(entity('p3'))),
    'select-where-name-semmy' => fn() => Person::select()->where(fn($p) => $p->name->equals('Semmy')),
    'where-some-implicit' => fn() => Person::select()->where(fn($p) => $p->friends->name->equals('Moa')),
    'where-some-explicit' => fn() => Person::select()->where(fn($p) => $p->friends->some(fn($f) => $f->name->equals('Moa'))),
    'where-every' => fn() => Person::select()->where(
        fn($p) => $p->friends->every(fn($f) => $f->name->equals('Moa')->or($f->name->equals('Jinx'))),
    ),
    'where-none' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->none(fn($f) => $f->hobby->equals('Chess'))),
    'where-some-not' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->some(fn($f) => $f->hobby->equals('Chess'))->not()),
    'where-equals-not' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->equals('Alice')->not()),
    'where-none-and-equals' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => $p->friends->none(fn($f) => $f->hobby->equals('Chess'))->and($p->name->equals('Bob')),
    ),
    'where-neq' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->notEquals('Alice')),
    'where-hobby-one-of' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->hobby->oneOf(['Chess', 'Go'])),
    'where-hobby-not-one-of' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->hobby->notOneOf(['Golf'])),
    'where-best-friend-one-of' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->bestFriend->oneOf([entity('p1'), entity('p2')])),
    'where-expr-default-to' => fn() => Person::select()->where(fn($p) => $p->hobby->defaultTo('none')->equals('none')),
    'where-expr-if-then' => fn() => Person::select()->where(
        fn($p) => Expr::ifThen($p->name->equals('Quinn'), 'quinn', $p->hobby->str())->equals('quinn'),
    ),
    'where-expr-not' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => Expr::not($p->name->equals('Alice')->and($p->hobby->equals('Chess'))),
    ),
    'where-sequences' => fn() => Person::select()->where(
        fn($p) => $p->friends->some(fn($f) => $f->name->equals('Jinx'))->and($p->name->equals('Semmy')),
    ),
    'outer-where' => fn() => Person::select(fn($p) => $p->friends)->where(fn($p) => $p->name->equals('Semmy')),
    'where-with-context' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->bestFriend->equals(QueryContext::get('user'))),
    'where-with-context-path' => fn() => Person::select(fn($p) => $p->name)->where(function ($p) {
        QueryContext::set('user', entity('p3'), Person::class);
        $userName = QueryContext::get('user', Person::class)->name;

        return $p->friends->some(fn($f) => $f->name->equals($userName));
    }),
    'select-one' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->equals(entity('p1')))->one(),
    'outer-where-limit' => fn() => Person::select(fn($p) => $p->name)
        ->where(fn($p) => $p->name->equals('Semmy')->or($p->name->equals('Moa')))
        ->limit(1),
    'outer-where-different-props-or' => fn() => Person::select(fn($p) => [$p->name, $p->hobby])
        ->where(fn($p) => $p->name->equals('Jinx')->or($p->hobby->equals('Jogging'))),
    'count-equals' => fn() => Person::select()->where(fn($p) => $p->friends->size()->equals(2)),

    // Order
    'sort-by-asc' => fn() => Person::select(fn($p) => $p->name)->orderBy(fn($p) => $p->name),
    'sort-by-desc' => fn() => Person::select(fn($p) => $p->name)->orderBy(fn($p) => $p->name, 'DESC'),

    // Counts
    'count-friends' => fn() => Person::select(fn($p) => $p->friends->size()),
    'count-nested-friends' => fn() => Person::select(fn($p) => $p->friends->friends->size()),
    'count-label' => fn() => Person::select(fn($p) => $p->friends->select(fn($f) => ['numFriends' => $f->friends->size()])),

    // Sub-selects
    'sub-select-single-prop' => fn() => Person::select(fn($p) => $p->bestFriend->select(fn($f) => ['name' => $f->name])),
    'sub-select-plural-custom' => fn() => Person::select(
        fn($p) => $p->friends->select(fn($f) => ['name' => $f->name, 'hobby' => $f->hobby]),
    ),
    'double-nested-sub-select' => fn() => Person::select(
        fn($p) => $p->friends->select(fn($f) => $f->bestFriend->select(fn($b) => ['name' => $b->name])),
    ),
    'sub-select-all-properties' => fn() => Person::select(fn($p) => $p->friends->selectAll()),
    'sub-select-all-properties-single' => fn() => Person::select(fn($p) => $p->bestFriend->selectAll()),
    'sub-select-all-primitives' => fn() => Person::select(
        fn($p) => $p->bestFriend->select(fn($f) => [$f->name, $f->birthDate, $f->isRealPerson]),
    ),
    'sub-select-array' => fn() => Person::select(fn($p) => $p->friends->select(fn($p) => [$p->name, $p->hobby])),
    'nested-queries2' => fn() => Person::select(fn($p) => [
        $p->friends->select(fn($f) => [
            $f->firstPet,
            $f->bestFriend->select(fn($b) => ['name' => $b->name]),
        ]),
    ]),
    'plural-filtered-nested-sub-select' => fn() => Person::select(
        fn($p) => $p->pluralTestProp
            ->where(fn($pp) => $pp->name->equals('Moa'))
            ->select(fn($pp) => [
                $pp->name,
                $pp->friends->select(fn($f) => [$f->name, $f->hobby]),
            ]),
    ),
    'nested-filtered-sub-selects' => fn() => Person::select(
        fn($p) => $p->pluralTestProp
            ->where(fn($pp) => $pp->name->equals('Moa'))
            ->select(fn($pp) => [
                $pp->name,
                $pp->friends
                    ->where(fn($f) => $f->name->equals('Jinx'))
                    ->select(fn($f) => [$f->name, $f->hobby]),
            ]),
    ),
    'triple-nested-sub-select' => fn() => Person::select(
        fn($p) => $p->friends->select(
            fn($f) => $f->bestFriend->select(
                fn($b) => $b->friends->select(fn($ff) => ['name' => $ff->name, 'hobby' => $ff->hobby]),
            ),
        ),
    ),
    'double-nested-singular-plural' => fn() => Person::select(
        fn($p) => $p->bestFriend->select(
            fn($b) => $b->friends->select(fn($f) => ['name' => $f->name, 'hobby' => $f->hobby]),
        ),
    ),
    'double-nested-plural-singular' => fn() => Person::select(
        fn($p) => $p->friends->select(
            fn($f) => $f->bestFriend->select(fn($b) => ['name' => $b->name, 'isReal' => $b->isRealPerson]),
        ),
    ),
    'sub-select-array-of-paths' => fn() => Person::select(fn($p) => $p->friends->select(fn($f) => [$f->name, $f->hobby, $f->birthDate])),
    'sub-select-singular-array-paths' => fn() => Person::select(
        fn($p) => $p->bestFriend->select(fn($b) => [$b->name, $b->hobby, $b->isRealPerson]),
    ),
    'sub-select-with-count' => fn() => Person::select(
        fn($p) => $p->friends->select(fn($f) => ['name' => $f->name, 'numFriends' => $f->friends->size()]),
    ),
    'mixed-path-and-sub-select' => fn() => Person::select(fn($p) => [
        $p->name,
        $p->friends->select(fn($f) => ['name' => $f->name, 'hobby' => $f->hobby]),
    ]),
    'multiple-sub-selects-in-array' => fn() => Person::select(fn($p) => [
        $p->friends->select(fn($f) => ['name' => $f->name]),
        $p->bestFriend->select(fn($b) => ['hobby' => $b->hobby]),
    ]),
    'sub-select-with-one' => fn() => Person::select(
        fn($p) => $p->friends->select(fn($f) => ['name' => $f->name, 'hobby' => $f->hobby]),
    )->where(fn($p) => $p->equals(entity('p1')))->one(),
    'sub-select-all-plural' => fn() => Person::select(fn($p) => $p->friends->selectAll()),
    'sub-select-all-singular' => fn() => Person::select(fn($p) => $p->bestFriend->selectAll()),
    'employee-sub-select' => fn() => Employee::select(
        fn($e) => $e->bestFriend->select(fn($b) => ['name' => $b->name, 'dept' => $b->department]),
    ),

    // What components need
    'preload-best-friend' => fn() => Person::select(fn($p) => $p->bestFriend->preloadFor(PersonNameCard::class)),
    'preload-best-friend-with-field-set' => fn() => Person::select(fn($p) => $p->bestFriend->preloadFor(FieldSet::for(Person::class, ['name']))),
    'query-builder-preload' => fn() => Select::of(Person::class)->select(fn($p) => [$p->name])->preload('bestFriend', PersonNameCard::class),

    // Leaving nodes out
    'minus-shape' => fn() => Person::select(fn($p) => $p->name)->minus(Employee::class),
    'minus-root-is-blank' => fn() => Person::select(fn($p) => $p->name)->minus(fn($p) => $p->isBlank()),
    'where-root-is-iri' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->isIri()),
    'minus-condition' => fn() => Person::select(fn($p) => $p->name)->minus(fn($p) => $p->hobby->equals('Chess')),
    'minus-chained' => fn() => Person::select(fn($p) => $p->name)->minus(Employee::class)->minus(fn($p) => $p->hobby->equals('Chess')),
    'minus-multi-property' => fn() => Person::select(fn($p) => $p->name)->minus(fn($p) => [$p->hobby, $p->nickNames]),
    'minus-nested-path' => fn() => Person::select(fn($p) => $p->name)->minus(fn($p) => [$p->bestFriend->name]),
    'minus-mixed' => fn() => Person::select(fn($p) => $p->name)->minus(fn($p) => [$p->hobby, $p->bestFriend->name]),
    'minus-single-property' => fn() => Person::select(fn($p) => $p->name)->minus(fn($p) => $p->hobby),

    // Computed values
    'expr-strlen' => fn() => Person::select(fn($p) => $p->name->strlen()),
    'expr-custom-key' => fn() => Person::select(fn($p) => ['nameLen' => $p->name->strlen()]),
    'expr-nested-path' => fn() => Person::select(fn($p) => $p->bestFriend->name->ucase()),
    'expr-multiple' => fn() => Person::select(fn($p) => [$p->name, $p->name->strlen()]),
    'where-expr-strlen' => fn() => Person::select(fn($p) => ['name' => $p->name])->where(fn($p) => $p->name->strlen()->gt(5)),
    'where-expr-arithmetic' => fn() => Person::select(fn($p) => ['name' => $p->name])->where(fn($p) => $p->name->strlen()->plus(10)->lt(100)),
    'where-expr-and-chain' => fn() => Person::select(fn($p) => ['name' => $p->name])
        ->where(fn($p) => $p->name->strlen()->gt(5)->and($p->name->strlen()->lt(20))),
    'where-expr-mixed' => fn() => Person::select(fn($p) => ['name' => $p->name])
        ->where(fn($p) => $p->name->equals('Bob'))
        ->where(fn($p) => $p->name->strlen()->gt(3)),
    'where-expr-update-builder' => fn() => Person::update(['hobby' => 'Archived'])->where(fn($p) => $p->name->strlen()->gt(3)),
    'where-expr-delete-builder' => fn() => Delete::of(Person::class)->where(fn($p) => $p->name->strlen()->gt(3)),
    'where-expr-nested-path' => fn() => Person::select(fn($p) => ['name' => $p->name])->where(fn($p) => $p->bestFriend->name->strlen()->gt(3)),
    'where-expr-with-projection' => fn() => Person::select(fn($p) => ['name' => $p->name, 'nameLen' => $p->name->strlen()])
        ->where(fn($p) => $p->name->strlen()->gt(2)),

    // Mutations
    'create-simple' => fn() => Person::create(['name' => 'Test Create', 'hobby' => 'Chess']),
    'create-with-friends' => fn() => Person::create([
        'name' => 'Test Create',
        'friends' => [entity('p2'), ['name' => 'New Friend']],
    ]),
    'create-with-fixed-id' => fn() => Person::create([
        '__id' => 'linked://tmp/entities/fixed-id',
        'name' => 'Fixed',
        'bestFriend' => entity('fixed-id-2'),
    ]),
    'delete-single' => fn() => Person::delete(entity('to-delete')),
    'delete-single-ref' => fn() => Person::delete('linked://tmp/entities/to-delete'),
    'delete-multiple' => fn() => Person::delete(entity('to-delete-1'), entity('to-delete-2')),
    'delete-multiple-full' => fn() => Person::delete(...[entity('to-delete-1'), entity('to-delete-2')]),
    'delete-all' => fn() => Person::deleteAll(),
    'delete-where' => fn() => Person::deleteWhere(fn($p) => $p->hobby->equals('Chess')),
    'delete-all-builder' => fn() => Delete::of(Person::class)->all(),
    'delete-where-builder' => fn() => Delete::of(Person::class)->where(fn($p) => $p->hobby->equals('Chess')),
    'update-simple' => fn() => Person::update(['hobby' => 'Chess'])->for(entity('p1')),
    'update-overwrite-set' => fn() => Person::update(['friends' => [entity('p2')]])->for(entity('p1')),
    'update-unset-single-undefined' => fn() => Person::update(['hobby' => null])->for(entity('p1')),
    'update-unset-single-null' => fn() => Person::update(['hobby' => null])->for(entity('p1')),
    'update-overwrite-nested' => fn() => Person::update(['bestFriend' => ['name' => 'Bestie']])->for(entity('p1')),
    'update-pass-id-references' => fn() => Person::update(['bestFriend' => entity('p2')])->for(entity('p1')),
    'update-add-remove-multi' => fn() => Person::update(['friends' => ['add' => [entity('p2')], 'remove' => [entity('p3')]]])->for(entity('p1')),
    'update-remove-multi' => fn() => Person::update(['friends' => ['remove' => entity('p2')]])->for(entity('p1')),
    'update-add-remove-same' => fn() => Person::update(['friends' => ['add' => entity('p2'), 'remove' => entity('p3')]])->for(entity('p1')),
    'update-unset-multi-undefined' => fn() => Person::update(['friends' => null])->for(entity('p1')),
    'update-nested-with-predefined-id' => fn() => Person::update([
        'bestFriend' => ['id' => 'linked://tmp/entities/p3-best-friend', 'name' => 'Bestie'],
    ])->for(entity('p1')),
    'update-birth-date' => fn() => Person::update(['birthDate' => new DateTimeImmutable('2020-01-01 UTC')])->for(entity('p1')),
    'update-for-all' => fn() => Person::update(['hobby' => 'Chess'])->forAll(),
    'update-where' => fn() => Person::update(['hobby' => 'Archived'])->where(fn($p) => $p->hobby->equals('Chess')),
    'update-expr-callback' => fn() => Dog::update(fn($p) => ['guardDogLevel' => $p->guardDogLevel->plus(1)])->for(entity('d1')),
    'update-expr-now' => fn() => Person::update(['birthDate' => Expr::now()])->for(entity('p1')),
    'update-expr-traversal' => fn() => Person::update(fn($p) => ['hobby' => $p->bestFriend->name->ucase()])->for(entity('p1')),
    'update-expr-shared-traversal' => fn() => Person::update(fn($p) => [
        'name' => $p->bestFriend->name->ucase(),
        'hobby' => $p->bestFriend->hobby->lcase(),
    ])->for(entity('p1')),
];
