<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;

/** States a `maxCount` for a property that had none, */
#[LinkedShape(targetClass: 'field:Restated')]
class Restated extends Unsealed
{
    /** @var list<string> */
    #[Property(maxCount: 5)]
    public array $unlimited;
}
