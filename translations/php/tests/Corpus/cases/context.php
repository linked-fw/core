<?php

declare(strict_types=1);

use Linked\Query\QueryContext;

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\People\Employee;
use Linked\Tests\Fixtures\People\Person;

/** The user, as a node that is known when the query is sent. */
$user = fn() => QueryContext::get('user', Person::class);
$signIn = fn() => QueryContext::set('user', entity('p3'), Person::class);

return [
    'subject' => fn() => Person::select(fn($p) => $p->name)->for($user()),
    'subject-set' => function () use ($signIn) {
        $signIn();

        return Person::select(fn($p) => $p->name)->for(QueryContext::get('user'));
    },
    'where' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->bestFriend->equals($user())),
    'where-set' => function () use ($user, $signIn) {
        $signIn();

        return Person::select(fn($p) => $p->name)->where(fn($p) => $p->bestFriend->equals($user()));
    },
    'where-subject' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->equals($user())),
    'where-set-relation' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->equals($user())),
    'where-some' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->some(fn($f) => $f->equals($user()))),
    'one-of' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->bestFriend->oneOf([$user(), entity('p2')])),
    'path' => function () use ($user, $signIn) {
        $signIn();

        return Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->equals($user()->name));
    },
    'minus' => fn() => Person::select(fn($p) => $p->name)->minus(fn($p) => $p->equals($user())),
    'inline-filter' => fn() => Person::select(fn($p) => $p->friends->where(fn($f) => $f->bestFriend->equals($user()))->name),
    'update-target' => fn() => Person::update(['hobby' => 'Chess'])->for($user()),
    'update-target-set' => function () use ($user, $signIn) {
        $signIn();

        return Person::update(['hobby' => 'Chess'])->for($user());
    },
    'update-value-set' => function () use ($user, $signIn) {
        $signIn();

        return Person::update(['bestFriend' => $user()])->for(entity('p1'));
    },
    'delete-set' => function () use ($user, $signIn) {
        $signIn();

        return Person::delete($user());
    },
    'upsert-target' => fn() => Person::upsert(['hobby' => 'Chess'])->for($user()),
    'update-value' => fn() => Person::update(['bestFriend' => $user()])->for(entity('p1')),
    'create-value' => fn() => Person::create(['friends' => [entity('p2'), $user()]]),
    'add' => fn() => Person::update(['friends' => ['add' => $user()]])->for(entity('p1')),
    'remove-set' => function () use ($user, $signIn) {
        $signIn();

        return Person::update(['friends' => ['remove' => $user()]])->for(entity('p1'));
    },
    'delete' => fn() => Person::delete($user()),
    'subject-then-changed' => function () use ($user, $signIn) {
        $signIn();
        $query = Person::select(fn($p) => $p->name)->for($user());
        QueryContext::set('user', entity('p4'), Person::class);

        return $query;
    },
    'subject-then-set' => function () use ($user) {
        $query = Person::select(fn($p) => $p->name)->for($user());
        QueryContext::set('user', entity('p4'), Person::class);

        return $query;
    },
    'subjects-then-changed' => function () use ($user, $signIn) {
        $signIn();
        $query = Person::select(fn($p) => $p->name)->forAll([$user(), entity('p1')]);
        QueryContext::set('user', entity('p4'), Person::class);

        return $query;
    },
    'update-target-then-changed' => function () use ($user, $signIn) {
        $signIn();
        $query = Person::update(['hobby' => 'Chess'])->for($user());
        QueryContext::set('user', entity('p4'), Person::class);

        return $query;
    },
    'update-target-then-set' => function () use ($user) {
        $query = Person::update(['hobby' => 'Chess'])->for($user());
        QueryContext::set('user', entity('p4'), Person::class);

        return $query;
    },
    'upsert-target-then-changed' => function () use ($user, $signIn) {
        $signIn();
        $query = Person::upsert(['hobby' => 'Chess'])->for($user());
        QueryContext::set('user', entity('p4'), Person::class);

        return $query;
    },
    'remove-then-changed' => function () use ($user, $signIn) {
        $signIn();
        $query = Person::update(['friends' => ['remove' => [$user()]]])->for(entity('p1'));
        QueryContext::set('user', entity('p4'), Person::class);

        return $query;
    },
    'remove-then-set' => function () use ($user) {
        $query = Person::update(['friends' => ['remove' => [$user()]]])->for(entity('p1'));
        QueryContext::set('user', entity('p4'), Person::class);

        return $query;
    },
    'add-set' => function () use ($user, $signIn) {
        $signIn();

        return Person::update(['friends' => ['add' => [$user()]]])->for(entity('p1'));
    },
    'subject-after-null' => fn() => Person::select(fn($p) => $p->name)->for(null)->for($user()),
    'subject-set-after-null' => function () use ($user, $signIn) {
        $signIn();

        return Person::select(fn($p) => $p->name)->for(null)->for($user());
    },
    'path-other-shape' => function () use ($user, $signIn) {
        $signIn();

        return Article::select(fn($p) => $p->title)->where(fn($a) => $a->author->name->equals($user()->name));
    },
    'path-override' => function () {
        QueryContext::set('user', entity('p3'), Employee::class);

        return Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->equals(QueryContext::get('user', Employee::class)->name));
    },
    'path-argument' => function () use ($user, $signIn) {
        $signIn();

        return Article::select(fn($a) => $a->title)->where(fn($a) => $a->title->contains($user()->name));
    },
    'path-field' => function () use ($user, $signIn) {
        $signIn();

        return Person::select(fn($p) => ['mine' => $p->name, 'theirs' => $user()->name]);
    },
    'path-field-other-shape' => function () use ($user, $signIn) {
        $signIn();

        return Article::select(fn($a) => ['title' => $a->title, 'theirs' => $user()->name]);
    },
    'path-size' => function () use ($user, $signIn) {
        $signIn();

        return Person::select(fn($p) => $p->name)->where(fn($p) => $p->friends->size()->gt($user()->friends->size()));
    },
    'path-size-first' => function () use ($user, $signIn) {
        $signIn();

        return Person::select(fn($p) => $p->name)->where(fn() => $user()->friends->size()->gt(1));
    },
    'path-size-other-shape' => function () use ($user, $signIn) {
        $signIn();

        return Article::select(fn($a) => $a->title)->where(fn($a) => $a->wordCount->gt($user()->friends->size()));
    },
    'sort-computed' => function () use ($user, $signIn) {
        $signIn();

        return Person::select(fn($p) => $p->name)->orderBy(fn($p) => $p->name->equals($user()->name));
    },
    'update-computed' => function () use ($user, $signIn) {
        $signIn();

        return Person::update(fn() => ['name' => $user()->name->ucase()])->for(entity('p1'));
    },
];
