<?php

declare(strict_types=1);

namespace Linked\Model;

/** No value at all: a mutation takes away what is there. */
final readonly class Cleared
{
    /** @param bool $evenIfRequired whether the shape may still demand a value */
    public function __construct(public bool $evenIfRequired = false) {}
}
