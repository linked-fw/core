<?php

declare(strict_types=1);

namespace Linked;

/** Ways to clear a property in a mutation, besides `null`. */
enum Clear
{
    /** Clears a property that has to have a value; `null` is refused there. */
    case EvenIfRequired;
}
