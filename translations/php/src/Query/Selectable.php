<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Model\Field;

/** What can be selected. */
interface Selectable
{
    /** @internal */
    public function toField(): Field;
}
