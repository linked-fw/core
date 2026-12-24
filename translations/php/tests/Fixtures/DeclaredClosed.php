<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures;

use Linked\Attribute\DisallowProperty;
use Linked\Attribute\LinkedShape;

#[LinkedShape(package: 'acme/declared')]
final class DeclaredClosed extends DeclaredAgain
{
    #[DisallowProperty]
    public ?int $integer;

    #[DisallowProperty]
    public ?bool $boolean;

    /** @var list<string> */
    #[DisallowProperty]
    public array $tags;
}
