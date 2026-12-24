<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedProperty;
use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Attribute\ObjectProperty;
use Linked\Node;
use Linked\Ontology\Shacl;
use Linked\Ontology\Xsd;
use Linked\Shape;
use Linked\Tests\Fixtures\People\Person;

#[LinkedShape(targetClass: 'field:Article', closed: true, ignoredProperties: ['field:importedFrom'])]
class Article extends Entry
{
    #[LiteralProperty(path: Field::title, minLength: 1, datatype: Xsd::string)]
    public string $title;

    #[LiteralProperty(path: Field::status, defaultValue: 'draft')]
    public ?Status $status;

    #[LiteralProperty(path: Field::rating, datatype: Xsd::decimal, minInclusive: 0, maxInclusive: 5)]
    public ?float $rating;

    #[LiteralProperty(path: Field::wordCount, minExclusive: 0, maxExclusive: 1_000_000)]
    public ?int $wordCount;

    /** @var list<string> */
    #[LiteralProperty(path: Field::tag, disjoint: 'field:title')]
    public array $tags;

    #[LiteralProperty(path: Field::published)]
    public ?bool $published;

    #[LiteralProperty(path: Field::publishedOn, datatype: Xsd::date, lessThan: 'field:expiresAt', lessThanOrEquals: 'field:updatedAt')]
    public ?\DateTimeImmutable $publishedOn;

    #[LiteralProperty(path: Field::updatedAt)]
    public ?\DateTimeImmutable $updatedAt;

    #[LiteralProperty(path: Field::embargo, datatype: Xsd::time)]
    public ?string $embargo;

    #[ObjectProperty(path: Field::author)]
    public ?Person $author;

    /** @var list<Section> */
    #[ObjectProperty(path: Field::section, shape: Section::class, contains: true, sortBy: Field::position)]
    public array $sections;

    /** @var list<Article> */
    #[ObjectProperty(path: Field::related, shape: Article::class)]
    public array $related;

    /** @var list<Topic> */
    #[ObjectProperty(path: Field::topic, class: 'field:Topic')]
    public array $topics;

    #[ObjectProperty(path: Field::mainTopic, class: 'field:Topic')]
    public ?Shape $mainTopic;

    #[ObjectProperty(path: Field::license, in: [Field::CC0, Field::CC_BY])]
    public ?Node $license;

    #[ObjectProperty(path: Field::publisher, hasValue: Field::FieldPress)]
    public ?Node $publisher;

    /** @var list<string|Node> */
    #[LinkedProperty(path: Field::source, nodeKind: [Shacl::IRI, Shacl::Literal])]
    public array $sources;

    #[ObjectProperty(path: Field::location, nodeKind: Shacl::BlankNodeOrIRI)]
    public ?Shape $location;

    #[LinkedProperty(path: Field::extra)]
    public mixed $extra;

    /** @var list<string> */
    #[LiteralProperty(path: Field::keyword, list: true)]
    public array $keywords;

    /** @var list<Node> */
    #[ObjectProperty(path: Field::contributor, list: true)]
    public array $contributors;

    /** @var list<string|Node> */
    #[LinkedProperty(path: Field::reference, list: true)]
    public array $references;
}
