<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\People;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Datatype;
use Linked\Node;
use Linked\Shape;

/** A property path of every kind. */
#[LinkedShape(targetClass: Vocabulary::PATHS . 'Node')]
final class PathNode extends Shape
{
    #[Property(path: [new Node(Vocabulary::PATHS . 'knows'), new Node(Vocabulary::PATHS . 'name')], datatype: Datatype::Any)]
    public ?string $friendName;

    /** @var list<string> */
    #[Property(path: ['alt' => [new Node(Vocabulary::PATHS . 'email'), new Node(Vocabulary::PATHS . 'phone')]], datatype: Datatype::Any)]
    public array $contact;

    #[Property(path: [['inv' => new Node(Vocabulary::PATHS . 'knows')], new Node(Vocabulary::PATHS . 'name')], datatype: Datatype::Any)]
    public ?string $knownByName;

    /** @var list<string> */
    #[Property(path: [['oneOrMore' => new Node(Vocabulary::PATHS . 'manages')], new Node(Vocabulary::PATHS . 'name')], datatype: Datatype::Any)]
    public array $reportNames;

    /** @var list<string> */
    #[Property(path: [['zeroOrMore' => new Node(Vocabulary::PATHS . 'knows')], new Node(Vocabulary::PATHS . 'name')], datatype: Datatype::Any)]
    public array $knowsChainNames;

    /** @var list<string> */
    #[Property(path: [['zeroOrOne' => new Node(Vocabulary::PATHS . 'knows')], new Node(Vocabulary::PATHS . 'name')], datatype: Datatype::Any)]
    public array $maybeKnownNames;
}
