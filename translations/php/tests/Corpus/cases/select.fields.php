<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\FieldNotes\PressReleaseShape;
use Linked\Tests\Fixtures\FieldNotes\Route;
use Linked\Tests\Fixtures\People\Metric;
use Linked\Tests\Fixtures\People\PathNode;
use Linked\Tests\Fixtures\People\Person;

return [
    'none' => fn() => Person::select(),
    'literal' => fn() => Person::select(fn($p) => $p->name),
    'literal-array' => fn() => Person::select(fn($p) => [$p->name]),
    'literals' => fn() => Person::select(fn($p) => [$p->hobby, $p->name, $p->birthDate, $p->isRealPerson]),
    'literal-set' => fn() => Person::select(fn($p) => $p->nickNames),
    'relation' => fn() => Person::select(fn($p) => $p->bestFriend),
    'relation-set' => fn() => Person::select(fn($p) => $p->friends),
    'nested' => fn() => Person::select(fn($p) => $p->bestFriend->name),
    'nested-set' => fn() => Person::select(fn($p) => $p->friends->name),
    'deep' => fn() => Person::select(fn($p) => $p->friends->bestFriend->bestFriend->name),
    'mixed' => fn() => Person::select(fn($p) => [$p->name, $p->friends, $p->bestFriend->name, $p->friends->friends->name]),
    'same-relation' => fn() => Person::select(fn($p) => [$p->bestFriend->name, $p->bestFriend->hobby]),
    'duplicate' => fn() => Person::select(fn($p) => [$p->name, $p->name]),
    'subject' => fn() => Person::select(fn($p) => [$p, $p->name]),
    'every-datatype' => fn() => Metric::select(fn($m) => [$m->score, $m->rating, $m->views, $m->count, $m->joinedOn, $m->scores]),
    'complex-paths' => fn() => PathNode::select(
        fn($n) => [$n->friendName, $n->contact, $n->knownByName, $n->reportNames, $n->knowsChainNames, $n->maybeKnownNames],
    ),
    'path-forms' => fn() => Route::select(fn($r) => [
        $r->iri,
        $r->prefixed,
        $r->sequence,
        $r->alternative,
        $r->previous->iri,
        $r->zeroOrMore,
        $r->negated->previous,
        $r->grouped,
        $r->bracketed,
    ]),
    'list' => fn() => Article::select(fn($a) => [$a->keywords, $a->contributors, $a->references]),
    'list-nested' => fn() => Article::select(fn($a) => $a->related->keywords),
    'inherited' => fn() => PressReleaseShape::select(fn($r) => [$r->title, $r->code, $r->contacts, $r->author->name]),
    'root-shape-properties' => fn() => Person::select(fn($p) => [$p->label, $p->type]),
    'empty-list' => fn() => Person::select(fn() => []),
];
