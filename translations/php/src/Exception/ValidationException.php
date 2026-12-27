<?php

declare(strict_types=1);

namespace Linked\Exception;

/** The data of a mutation does not fit its shape. Everything wrong is reported at once. */
final class ValidationException extends \InvalidArgumentException implements LinkedException
{
    /** @param non-empty-list<string> $violations one sentence per problem */
    public function __construct(public readonly array $violations)
    {
        parent::__construct(implode("\n", $violations));
    }
}
