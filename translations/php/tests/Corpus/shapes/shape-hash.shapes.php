<?php

declare(strict_types=1);

use Linked\Graph\ComponentsGraph;
use Linked\Graph\DraftGraph;
use Linked\Graph\NamedGraph;
use Linked\Graph\OntologyGraph;
use Linked\Graph\OntologySync;
use Linked\Graph\ShapesGraph;
use Linked\RdfList;
use Linked\Shacl\NodeShape;
use Linked\Shacl\PathList;
use Linked\Shacl\PathNode;
use Linked\Shacl\PropertyGroup;
use Linked\Shacl\PropertyShape;
use Linked\Shape;

use function Linked\Tests\Corpus\extendedShape;
use function Linked\Tests\Corpus\sparseShape;

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\FieldNotes\Awake;
use Linked\Tests\Fixtures\FieldNotes\Blank;
use Linked\Tests\Fixtures\FieldNotes\Entry;
use Linked\Tests\Fixtures\FieldNotes\IndexCard;
use Linked\Tests\Fixtures\FieldNotes\NativeTypes;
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

return [
    'Topic' => fn() => Topic::class,
    'Section' => fn() => Section::class,
    'Entry' => fn() => Entry::class,
    'Article' => fn() => Article::class,
    'PressRelease' => fn() => PressReleaseShape::class,
    'Part' => fn() => Part::class,
    'SubTopic' => fn() => SubTopic::class,
    'IndexCard' => fn() => IndexCard::class,
    'Trail' => fn() => Trail::class,
    'Specimen' => fn() => Specimen::class,
    'Crate' => fn() => Crate::class,
    'Patterns' => fn() => Patterns::class,
    'Sealed' => fn() => Sealed::class,
    'NativeTypes' => fn() => NativeTypes::class,
    'Extended' => fn() => extendedShape(),
    'core-Shape' => fn() => Shape::class,
    'core-NodeShape' => fn() => NodeShape::class,
    'core-PropertyShape' => fn() => PropertyShape::class,
    'core-List' => fn() => RdfList::class,
    'core-PathNode' => fn() => PathNode::class,
    'core-PathList' => fn() => PathList::class,
    'core-PropertyGroup' => fn() => PropertyGroup::class,
    'core-OntologySync' => fn() => OntologySync::class,
    'core-NamedGraph' => fn() => NamedGraph::class,
    'core-OntologyGraph' => fn() => OntologyGraph::class,
    'core-ShapesGraph' => fn() => ShapesGraph::class,
    'core-ComponentsGraph' => fn() => ComponentsGraph::class,
    'core-DraftGraph' => fn() => DraftGraph::class,
    'Resealed' => fn() => Resealed::class,
    'Awake' => fn() => Awake::class,
    'Reopened' => fn() => Reopened::class,
    'Blank' => fn() => Blank::class,
    'Sparse' => fn() => sparseShape(),
    'Translated' => fn() => Translated::class,
];
