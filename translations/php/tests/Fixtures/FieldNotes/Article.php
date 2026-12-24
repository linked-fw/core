<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Datatype;
use Linked\ListOf;
use Linked\Node;
use Linked\NodeKind;
use Linked\Shape;
use Linked\Tests\Fixtures\People\Person;

#[LinkedShape(targetClass: 'field:Article', closed: true, ignoredProperties: ['field:importedFrom'])]
class Article extends Entry
{
    #[Property(path: new Node(Field::NS . 'title'), minLength: 1, datatype: Datatype::String)]
    public string $title;

    #[Property(path: new Node(Field::NS . 'status'), defaultValue: 'draft')]
    public ?Status $status;

    #[Property(path: new Node(Field::NS . 'rating'), datatype: Datatype::Decimal, minInclusive: 0, maxInclusive: 5)]
    public ?float $rating;

    #[Property(path: new Node(Field::NS . 'wordCount'), minExclusive: 0, maxExclusive: 1_000_000)]
    public ?int $wordCount;

    /** @var list<string> */
    #[Property(path: new Node(Field::NS . 'tag'), datatype: Datatype::Any, disjoint: 'field:title')]
    public array $tags;

    #[Property(path: new Node(Field::NS . 'published'))]
    public ?bool $published;

    #[Property(path: new Node(Field::NS . 'publishedOn'), datatype: Datatype::Date, lessThan: 'field:expiresAt', lessThanOrEquals: 'field:updatedAt')]
    public ?\DateTimeImmutable $publishedOn;

    #[Property(path: new Node(Field::NS . 'updatedAt'))]
    public ?\DateTimeImmutable $updatedAt;

    #[Property(path: new Node(Field::NS . 'embargo'), datatype: Datatype::Time)]
    public ?string $embargo;

    #[Property(path: new Node(Field::NS . 'author'))]
    public ?Person $author;

    /** @var list<Section> */
    #[Property(path: new Node(Field::NS . 'section'), shape: Section::class, contains: true, sortBy: new Node(Field::NS . 'position'))]
    public array $sections;

    /** @var list<Article> */
    #[Property(path: new Node(Field::NS . 'related'), shape: Article::class)]
    public array $related;

    /** @var list<Topic> */
    #[Property(path: new Node(Field::NS . 'topic'), class: 'field:Topic')]
    public array $topics;

    #[Property(path: new Node(Field::NS . 'mainTopic'), class: 'field:Topic')]
    public ?Shape $mainTopic;

    #[Property(path: new Node(Field::NS . 'license'), in: [new Node(Field::NS . 'CC0'), new Node(Field::NS . 'CC-BY')])]
    public ?Node $license;

    #[Property(path: new Node(Field::NS . 'publisher'), hasValue: new Node(Field::NS . 'FieldPress'))]
    public ?Node $publisher;

    /** @var list<string|Node> */
    #[Property(path: new Node(Field::NS . 'source'), nodeKind: [NodeKind::Iri, NodeKind::Literal])]
    public array $sources;

    #[Property(path: new Node(Field::NS . 'location'), nodeKind: NodeKind::BlankNodeOrIri)]
    public ?Shape $location;

    #[Property(path: new Node(Field::NS . 'extra'))]
    public mixed $extra;

    /** @var list<string> */
    #[Property(path: new Node(Field::NS . 'keyword'), list: ListOf::Literals)]
    public array $keywords;

    /** @var list<Node> */
    #[Property(path: new Node(Field::NS . 'contributor'), list: ListOf::Nodes)]
    public array $contributors;

    /** @var list<string|Node> */
    #[Property(path: new Node(Field::NS . 'reference'), list: ListOf::Anything)]
    public array $references;
}
