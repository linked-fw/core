<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\DisallowProperty;
use Linked\Attribute\LinkedShape;

/** Only the property that states a `maxCount` itself is really closed. */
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
