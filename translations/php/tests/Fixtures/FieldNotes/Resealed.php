<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\DisallowProperty;
use Linked\Attribute\LinkedShape;

/** so that it can be disallowed. */
#[LinkedShape(targetClass: 'field:Resealed')]
class Resealed extends Restated
{
    /** @var list<string> */
    #[DisallowProperty]
    public array $unlimited;
}
