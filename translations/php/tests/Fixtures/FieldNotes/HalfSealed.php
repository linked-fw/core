<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;

#[LinkedShape(targetClass: 'field:HalfSealed')]
class HalfSealed extends Unsealed
{
    /** @var list<string> */
    #[Property(maxLength: 9)]
    public array $narrowed;
}
