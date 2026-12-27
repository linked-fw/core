<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\DisallowProperty;
use Linked\Attribute\LinkedShape;

/** Takes no value, also where the parent asked for one while it was switched off. */
#[LinkedShape(targetClass: 'field:Awake')]
final class Awake extends Dormant
{
    /** @var list<string> */
    #[DisallowProperty]
    public array $idle;
}
