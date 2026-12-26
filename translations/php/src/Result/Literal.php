<?php

declare(strict_types=1);

namespace Linked\Result;

/** A literal as a triple has it: its text, the IRI of its datatype, and its language if it has one. */
final readonly class Literal
{
    public function __construct(
        public string $value,
        public string $datatype,
        public ?string $language = null,
    ) {}
}
