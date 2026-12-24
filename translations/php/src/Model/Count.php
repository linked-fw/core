<?php

declare(strict_types=1);

namespace Linked\Model;

/** The number of values a path leads to, or that a property of a context has. */
final readonly class Count implements Value
{
    public function __construct(public Path|ContextId $path) {}
}
