<?php

declare(strict_types=1);

namespace Linked\Model;

/** One entry of a selection. */
abstract readonly class Field
{
    public function __construct(public ?string $name = null) {}

    abstract public function named(string $name): self;
}
