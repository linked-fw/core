<?php

declare(strict_types=1);

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\People\Metric;
use Linked\Tests\Fixtures\People\Person;

return [
    'midnight' => fn() => Person::create(['birthDate' => new DateTimeImmutable('2020-01-01', new DateTimeZone('UTC'))]),
    'milliseconds' => fn() => Person::create(['birthDate' => new DateTimeImmutable('2020-02-29T23:59:59.007Z')]),
    'offset' => fn() => Person::create(['birthDate' => new DateTimeImmutable('2020-01-01T00:30:00+02:00')]),
    'before-epoch' => fn() => Person::create(['birthDate' => new DateTimeImmutable('1899-12-31T12:00:00Z')]),
    'early-year' => fn() => Person::create(['birthDate' => new DateTime('0099-03-01T00:00:00Z')]),
    'date-only-datatype' => fn() => Metric::create(['joinedOn' => new DateTimeImmutable('2024-12-31T00:00:00Z')]),
    'time' => fn() => Article::update(['embargo' => '14:30:00.250Z'])->for(entity('a1')),
    'date-only-with-time' => fn() => Metric::create(['joinedOn' => new DateTimeImmutable('2024-12-31T14:30:00Z')]),
];
