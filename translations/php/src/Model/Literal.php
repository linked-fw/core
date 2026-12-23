<?php

declare(strict_types=1);

namespace Linked\Model;

final readonly class Literal implements Value
{
    public function __construct(public string|int|float|bool|\DateTimeInterface $value) {}
}
