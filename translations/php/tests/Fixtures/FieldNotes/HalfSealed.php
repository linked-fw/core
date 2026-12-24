<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedProperty;
use Linked\Attribute\LinkedShape;

#[LinkedShape(targetClass: 'field:HalfSealed')]
class HalfSealed extends Unsealed
{
    /** @var list<string> */
    #[LinkedProperty(maxLength: 9)]
    public array $narrowed;
}
