<?php

declare(strict_types=1);

namespace Linked;

/** A reference to a node by its IRI. */
final readonly class Node
{
    /** @param string $id the IRI exactly as it is; {@see Node::of()} also takes a prefixed name */
    public function __construct(public string $id) {}

    /** A node by its IRI or prefixed name (`ex:moa`). */
    public static function of(string $name): self
    {
        return new self(Prefixes::resolve($name));
    }
}
