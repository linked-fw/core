<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;

/** Redeclares properties to see what stays. */
#[LinkedShape(package: 'acme/declared')]
class DeclaredAgain extends Declared
{
    #[Property(description: 'narrowed')]
    public string $code;

    #[Property(description: 'narrowed')]
    public ?Colour $colour;

    #[Property(description: 'narrowed')]
    public ?int $integer;
}
