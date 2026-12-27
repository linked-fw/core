<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Attribute\ObjectProperty;

/** Redeclares properties to see what stays. */
#[LinkedShape(package: 'acme/declared')]
class DeclaredAgain extends Declared
{
    #[LiteralProperty(description: 'narrowed')]
    public string $code;

    #[ObjectProperty(description: 'narrowed')]
    public ?Colour $colour;

    #[LiteralProperty(description: 'narrowed')]
    public ?int $integer;
}
