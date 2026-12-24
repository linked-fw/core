<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\DisallowProperty;
use Linked\Attribute\LinkedShape;

/** None of these takes a value, whatever a parent states about it. */
#[LinkedShape(targetClass: 'field:Sealed')]
class Sealed extends HalfSealed
{
    /** @var list<string> */
    #[DisallowProperty]
    public array $stated;

    /** @var list<string> */
    #[DisallowProperty]
    public array $unlimited;

    /** @var list<string> */
    #[DisallowProperty]
    public array $listed;

    /** @var list<string> */
    #[DisallowProperty]
    public array $narrowed;
}
