<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedProperty;
use Linked\Attribute\LinkedShape;

/** Declares a disallowed property again, without a `maxCount`: it stays disallowed. */
#[LinkedShape(targetClass: 'field:Reopened')]
class Reopened extends Sealed
{
    /** @var list<string> */
    #[LinkedProperty(maxLength: 4)]
    public array $stated;
}
