<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Attribute\ObjectProperty;
use Linked\Node;
use Linked\Ontology\Shacl;
use Linked\Ontology\Xsd;
use Linked\Shape;

/** What is hard to write: texts, numbers, dates, IRIs. */
#[LinkedShape(targetClass: 'field:Specimen', description: "Line one.\nA \"quoted\" word, a back\\slash, a\ttab: é ☕ 🎉")]
final class Specimen extends Shape
{
    /** @var list<float> */
    #[LiteralProperty(path: Field::amount, datatype: Xsd::decimal, minInclusive: -0.5, maxExclusive: 1e21, defaultValue: 1e-7)]
    public array $amount;

    /** @var list<int> */
    #[LiteralProperty(path: Field::level, datatype: Xsd::integer, in: [3, 1, 2.5], hasValue: 3)]
    public array $levels;

    #[LiteralProperty(path: Field::active, defaultValue: false, hasValue: true)]
    public ?bool $active;

    #[LiteralProperty(path: Field::seenOn, datatype: Xsd::date, defaultValue: new \DateTimeImmutable('2024-02-29T00:00:00Z'))]
    public ?\DateTimeImmutable $seenOn;

    #[LiteralProperty(path: Field::opensAt, datatype: Xsd::time, defaultValue: '09:30:00')]
    public ?string $opensAt;

    /**
     * Repeated and mixed members, kept in order.
     *
     * @var list<mixed>
     */
    #[LiteralProperty(path: Field::mark, in: ['b', 'a', 'b', '', Field::Mark, true])]
    public array $marks;

    /** @var list<string> */
    #[LiteralProperty(path: Field::code, pattern: '^\d+\/"[\\\\w]"$', order: 0, displayRank: 2, displayHidden: false)]
    public array $code;

    /** @var list<Node> */
    #[ObjectProperty(path: Field::habitat, nodeKind: Shacl::BlankNode, class: Field::Habitat, minCount: 0)]
    public array $habitats;

    /**
     * Local names Turtle cannot write behind a prefix.
     *
     * @var list<Node>
     */
    #[ObjectProperty(path: Field::a_b, nodeKind: Shacl::IRI, hasValue: Field::ends_with_, defaultValue: new Node(Field::NS))]
    public array $awkward;
}
