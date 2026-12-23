<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures;

use Linked\Attribute\Disallow;
use Linked\Attribute\LinkedShape;

#[LinkedShape(package: 'acme/declared')]
final class DeclaredClosed extends DeclaredAgain
{
    #[Disallow]
    public ?int $integer;

    #[Disallow]
    public ?bool $boolean;

    /** @var list<string> */
    #[Disallow]
    public array $tags;
}
