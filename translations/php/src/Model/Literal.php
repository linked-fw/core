<?php

declare(strict_types=1);

namespace Linked\Model;

final readonly class Literal implements Value
{
    public string|int|float|bool|\DateTimeImmutable $value;

    public function __construct(string|int|float|bool|\DateTimeInterface $value)
    {
        // A date may be one that changes; the query keeps what it was given.
        $this->value = $value instanceof \DateTimeInterface ? \DateTimeImmutable::createFromInterface($value) : $value;
    }
}
