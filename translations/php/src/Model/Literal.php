<?php

declare(strict_types=1);

namespace Linked\Model;

use Linked\TypedLiteral;

final readonly class Literal implements Value
{
    public string|int|float|bool|\DateTimeImmutable|TypedLiteral $value;

    public function __construct(string|int|float|bool|\DateTimeInterface|TypedLiteral $value)
    {
        // A date may be one that changes; the query keeps what it was given.
        $this->value = $value instanceof \DateTimeInterface ? \DateTimeImmutable::createFromInterface($value) : $value;
    }
}
