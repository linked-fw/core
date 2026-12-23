<?php

declare(strict_types=1);

namespace Linked\Model;

/** The number of values a path leads to. */
final readonly class Count implements Value
{
    public function __construct(public Path $path) {}
}
