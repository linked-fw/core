<?php

declare(strict_types=1);

namespace Linked\Model;

use Linked\Meta\LiteralType;

final readonly class ComputedField extends Field
{
    public function __construct(
        public Value $value,
        public LiteralType $type,
        ?string $name = null,
    ) {
        parent::__construct($name);
    }

    #[\Override]
    public function named(string $name): self
    {
        return new self($this->value, $this->type, $name);
    }
}
