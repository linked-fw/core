<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\People;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Shape;

/** A property path of every kind. */
#[LinkedShape(targetClass: Paths::Node)]
final class PathNode extends Shape
{
    #[LiteralProperty(path: [Paths::knows, Paths::name])]
    public ?string $friendName;

    /** @var list<string> */
    #[LiteralProperty(path: ['alt' => [Paths::email, Paths::phone]])]
    public array $contact;

    #[LiteralProperty(path: [['inv' => Paths::knows], Paths::name])]
    public ?string $knownByName;

    /** @var list<string> */
    #[LiteralProperty(path: [['oneOrMore' => Paths::manages], Paths::name])]
    public array $reportNames;

    /** @var list<string> */
    #[LiteralProperty(path: [['zeroOrMore' => Paths::knows], Paths::name])]
    public array $knowsChainNames;

    /** @var list<string> */
    #[LiteralProperty(path: [['zeroOrOne' => Paths::knows], Paths::name])]
    public array $maybeKnownNames;
}
