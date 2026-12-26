<?php

declare(strict_types=1);

namespace Linked\Model;

/** A value, a relation, a count, or a relation with a selection of its own. */
final readonly class PathField extends Field
{
    public function __construct(
        public Path $path,
        ?string $name = null,
        public bool $isCount = false,
        public ?Selection $selection = null,
    ) {
        parent::__construct($name);
    }

    #[\Override]
    public function named(string $name): self
    {
        return new self($this->path, $name, $this->isCount, $this->selection);
    }

    public function selecting(?Selection $selection): self
    {
        return new self($this->path, $this->name, $this->isCount, $selection);
    }
}
