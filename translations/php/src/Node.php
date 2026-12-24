<?php

declare(strict_types=1);

namespace Linked;

/** A reference to a node by its IRI. */
final readonly class Node implements NodeReference
{
    /** @param string $id the IRI exactly as it is; {@see Node::of()} also takes a prefixed name */
    public function __construct(public string $id) {}

    /** A node by its IRI or prefixed name (`ex:moa`). */
    public static function of(string $name): self
    {
        return new self(Prefix::toFull($name));
    }

    /**
     * Makes nodes in a namespace: `$ex = Node::createNameSpace('https://example.org/'); $ex('moa')`.
     *
     * @return \Closure(string): self
     */
    public static function createNameSpace(string $iri): \Closure
    {
        return static fn(string $local): self => new self($iri . $local);
    }

    public function iri(): string
    {
        return $this->id;
    }
}
