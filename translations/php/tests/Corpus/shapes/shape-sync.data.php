<?php

declare(strict_types=1);

use Linked\Dataset;
use Linked\Shacl\ShapeSync;
use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\FieldNotes\Entry;
use Linked\Tests\Fixtures\FieldNotes\IndexCard;
use Linked\Tests\Fixtures\FieldNotes\PressReleaseShape;
use Linked\Tests\Fixtures\FieldNotes\Section;
use Linked\Tests\Fixtures\FieldNotes\Specimen;
use Linked\Tests\Fixtures\FieldNotes\SubTopic;
use Linked\Tests\Fixtures\FieldNotes\Topic;
use Linked\Tests\Fixtures\FieldNotes\Trail;
use Linked\Tests\Fixtures\Inventory\Crate;
use Linked\Tests\Fixtures\Inventory\Part;

return [
    'Topic' => fn(Dataset $store) => ShapeSync::one(Topic::class, $store, force: true),
    'Section' => fn(Dataset $store) => ShapeSync::one(Section::class, $store, force: true),
    'Entry' => fn(Dataset $store) => ShapeSync::one(Entry::class, $store, force: true),
    'Article' => fn(Dataset $store) => ShapeSync::one(Article::class, $store, force: true),
    'PressRelease' => fn(Dataset $store) => ShapeSync::one(PressReleaseShape::class, $store, force: true),
    'Part' => fn(Dataset $store) => ShapeSync::one(Part::class, $store, force: true),
    'SubTopic' => fn(Dataset $store) => ShapeSync::one(SubTopic::class, $store, force: true),
    'IndexCard' => fn(Dataset $store) => ShapeSync::one(IndexCard::class, $store, force: true),
    'Trail' => fn(Dataset $store) => ShapeSync::one(Trail::class, $store, force: true),
    'Specimen' => fn(Dataset $store) => ShapeSync::one(Specimen::class, $store, force: true),
    'Crate' => fn(Dataset $store) => ShapeSync::one(Crate::class, $store, force: true),
];
