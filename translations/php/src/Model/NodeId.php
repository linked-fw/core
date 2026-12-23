<?php

declare(strict_types=1);

namespace Linked\Model;

/** A node known by its IRI. */
final readonly class NodeId implements Value
{
    public function __construct(public string $id) {}
}
