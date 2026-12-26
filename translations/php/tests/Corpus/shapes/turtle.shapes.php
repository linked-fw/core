<?php

declare(strict_types=1);

use Linked\Shacl\ShapeTurtle;

use function Linked\Tests\Corpus\extendedShape;
use function Linked\Tests\Corpus\sparseShape;

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\FieldNotes\Awake;
use Linked\Tests\Fixtures\FieldNotes\Blank;
use Linked\Tests\Fixtures\FieldNotes\Entry;
use Linked\Tests\Fixtures\FieldNotes\IndexCard;
use Linked\Tests\Fixtures\FieldNotes\Patterns;
use Linked\Tests\Fixtures\FieldNotes\PressReleaseShape;
use Linked\Tests\Fixtures\FieldNotes\Reopened;
use Linked\Tests\Fixtures\FieldNotes\Resealed;
use Linked\Tests\Fixtures\FieldNotes\Sealed;
use Linked\Tests\Fixtures\FieldNotes\Section;
use Linked\Tests\Fixtures\FieldNotes\Specimen;
use Linked\Tests\Fixtures\FieldNotes\SubTopic;
use Linked\Tests\Fixtures\FieldNotes\Topic;
use Linked\Tests\Fixtures\FieldNotes\Trail;
use Linked\Tests\Fixtures\FieldNotes\Translated;
use Linked\Tests\Fixtures\Inventory\Crate;
use Linked\Tests\Fixtures\Inventory\Part;
use Linked\Tests\Fixtures\People\Dog;
use Linked\Tests\Fixtures\People\Employee;
use Linked\Tests\Fixtures\People\Metric;
use Linked\Tests\Fixtures\People\Person;
use Linked\Tests\Fixtures\People\Pet;

return [
    'Person' => fn() => ShapeTurtle::of([Person::class], ['field' => 'https://example.org/field/']),
    'Employee' => fn() => ShapeTurtle::of([Employee::class], ['field' => 'https://example.org/field/']),
    'Pet' => fn() => ShapeTurtle::of([Pet::class], ['field' => 'https://example.org/field/']),
    'Dog' => fn() => ShapeTurtle::of([Dog::class], ['field' => 'https://example.org/field/']),
    'Metric' => fn() => ShapeTurtle::of([Metric::class], ['field' => 'https://example.org/field/']),
    'Topic' => fn() => ShapeTurtle::of([Topic::class], ['field' => 'https://example.org/field/']),
    'Section' => fn() => ShapeTurtle::of([Section::class], ['field' => 'https://example.org/field/']),
    'Entry' => fn() => ShapeTurtle::of([Entry::class], ['field' => 'https://example.org/field/']),
    'Article' => fn() => ShapeTurtle::of([Article::class], ['field' => 'https://example.org/field/']),
    'PressRelease' => fn() => ShapeTurtle::of([PressReleaseShape::class], ['field' => 'https://example.org/field/']),
    'Part' => fn() => ShapeTurtle::of([Part::class], ['field' => 'https://example.org/field/']),
    'SubTopic' => fn() => ShapeTurtle::of([SubTopic::class], ['field' => 'https://example.org/field/']),
    'IndexCard' => fn() => ShapeTurtle::of([IndexCard::class], ['field' => 'https://example.org/field/']),
    'Trail' => fn() => ShapeTurtle::of([Trail::class], ['field' => 'https://example.org/field/']),
    'Specimen' => fn() => ShapeTurtle::of([Specimen::class], ['field' => 'https://example.org/field/']),
    'Crate' => fn() => ShapeTurtle::of([Crate::class], ['field' => 'https://example.org/field/']),
    'Patterns' => fn() => ShapeTurtle::of([Patterns::class], ['field' => 'https://example.org/field/']),
    'Sealed' => fn() => ShapeTurtle::of([Sealed::class], ['field' => 'https://example.org/field/']),
    'Extended' => fn() => ShapeTurtle::of([extendedShape()], ['field' => 'https://example.org/field/']),
    'Resealed' => fn() => ShapeTurtle::of([Resealed::class], ['field' => 'https://example.org/field/']),
    'Awake' => fn() => ShapeTurtle::of([Awake::class], ['field' => 'https://example.org/field/']),
    'Reopened' => fn() => ShapeTurtle::of([Reopened::class], ['field' => 'https://example.org/field/']),
    'Blank' => fn() => ShapeTurtle::of([Blank::class], ['field' => 'https://example.org/field/']),
    'Sparse' => fn() => ShapeTurtle::of([sparseShape()], ['field' => 'https://example.org/field/']),
    'Translated' => fn() => ShapeTurtle::of([Translated::class], ['field' => 'https://example.org/field/']),
];
