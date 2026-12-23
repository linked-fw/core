<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Datatype;
use Linked\Node;
use Linked\NodeKind;
use Linked\Shape;

/** What is hard to write: texts, numbers, dates, IRIs. */
#[LinkedShape(targetClass: 'field:Specimen', description: "Line one.\nA \"quoted\" word, a back\\slash, a\ttab: é ☕ 🎉")]
final class Specimen extends Shape
{
    /** @var list<float> */
    #[Property(path: new Node(Field::NS . 'amount'), datatype: Datatype::Decimal, minInclusive: -0.5, maxExclusive: 1e21, defaultValue: 1e-7)]
    public array $amount;

    /** @var list<int> */
    #[Property(path: new Node(Field::NS . 'level'), datatype: Datatype::Integer, in: [3, 1, 2.5], hasValue: 3)]
    public array $levels;

    #[Property(path: new Node(Field::NS . 'active'), defaultValue: false, hasValue: true)]
    public ?bool $active;

    #[Property(path: new Node(Field::NS . 'seenOn'), datatype: Datatype::Date, defaultValue: new \DateTimeImmutable('2024-02-29T00:00:00Z'))]
    public ?\DateTimeImmutable $seenOn;

    #[Property(path: new Node(Field::NS . 'opensAt'), datatype: Datatype::Time, defaultValue: '09:30:00')]
    public ?string $opensAt;

    /**
     * Repeated and mixed members, kept in order.
     *
     * @var list<mixed>
     */
    #[Property(path: new Node(Field::NS . 'mark'), datatype: Datatype::Any, in: ['b', 'a', 'b', '', new Node(Field::NS . 'Mark'), true])]
    public array $marks;

    /** @var list<string> */
    #[Property(path: new Node(Field::NS . 'code'), datatype: Datatype::Any, pattern: '^\d+\/"[\\\\w]"$', order: 0, displayRank: 2, displayHidden: false)]
    public array $code;

    /** @var list<Node> */
    #[Property(path: new Node(Field::NS . 'habitat'), nodeKind: NodeKind::BlankNode, class: new Node(Field::NS . 'Habitat'), minCount: 0)]
    public array $habitats;

    /**
     * Local names Turtle cannot write behind a prefix.
     *
     * @var list<Node>
     */
    #[Property(path: new Node(Field::NS . 'a/b'), nodeKind: NodeKind::Iri, hasValue: new Node(Field::NS . 'ends-with.'), defaultValue: new Node(Field::NS))]
    public array $awkward;
}
