<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\Declared;
use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\FieldNotes\Booking;
use Linked\Tests\Fixtures\People\Metric;
use Linked\Tests\Fixtures\People\Person;

use function PHPStan\Testing\assertType;

// A list of rows, or one row, by how the query names its nodes.
assertType('list<Linked\Result\Row<Linked\Tests\Fixtures\People\Person>>', Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->equals('Moa'))->exec());
assertType('Linked\Result\Row<Linked\Tests\Fixtures\People\Person>|null', Person::select(fn($p) => $p->name)->for('ex:moa')->exec());
assertType('Linked\Result\Row<Linked\Tests\Fixtures\People\Person>|null', Person::select(fn($p) => $p->name)->one()->exec());
assertType('list<Linked\Result\Row<Linked\Tests\Fixtures\People\Person>>', Person::select(fn($p) => $p->name)->for('ex:moa')->forAll()->exec());
assertType('Linked\Result\Row<Linked\Tests\Fixtures\People\Person>', Person::create(['name' => 'Moa'])->exec());
assertType('Linked\Result\Row<Linked\Tests\Fixtures\People\Person>|null', Person::update(['name' => 'Moa'])->for('ex:moa')->exec());
assertType('Linked\Result\Row<Linked\Tests\Fixtures\People\Person>', Person::upsert(['name' => 'Moa'])->for('ex:moa')->exec());
assertType('Linked\Result\DeleteResult', Person::delete('ex:moa')->exec());

foreach (Person::select(fn($p) => [$p->name, $p->friends->name])->exec() as $person) {
    assertType('string', $person->id);
    assertType('string|null', $person->name);
    assertType('bool|null', $person->isRealPerson);
    assertType('DateTimeImmutable|null', $person->birthDate);
    assertType('list', $person->nickNames);
    assertType('Linked\Result\Row<Linked\Tests\Fixtures\People\Person>|null', $person->bestFriend);
    assertType('list<Linked\Result\Row<Linked\Tests\Fixtures\People\Person>>', $person->friends);
    // The query may have given names of its own.
    assertType('mixed', $person->friendCount);
}
foreach (Article::select(fn($a) => $a->keywords)->exec() as $article) {
    assertType('list', $article->keywords);
}
foreach (Metric::selectAll()->exec() as $metric) {
    assertType('int|null', $metric->count);
    assertType('list<float>', $metric->scores);
}
foreach (Declared::selectAll()->exec() as $row) {
    assertType('int|null', $row->integer);
    assertType('float|null', $row->double);
    assertType('Linked\Tests\Fixtures\Colour|null', $row->colour);
}
foreach (Booking::selectAll()->exec() as $booking) {
    assertType('Linked\TypedLiteral|null', $booking->code);
    assertType('Linked\Tests\Fixtures\FieldNotes\Span|null', $booking->during);
    assertType('list<Linked\Tests\Fixtures\FieldNotes\Span>', $booking->breaks);
}
