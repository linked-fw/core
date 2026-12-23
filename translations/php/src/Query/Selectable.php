<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Model\Field;

/**
 * What can be selected.
 *
 * A loop over it is an error, not a loop over nothing.
 *
 * @extends \IteratorAggregate<never, never>
 */
interface Selectable extends \IteratorAggregate
{
    /** @internal */
    public function toField(): Field;
}
