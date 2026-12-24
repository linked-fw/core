<?php

declare(strict_types=1);

namespace Linked\Exception;

/** A query asks for something that does not exist, or that the wire format cannot say. */
class QueryException extends \LogicException implements LinkedException
{
    /** @param bool $outcomeUnknown whether it is about a write, or a commit, that may have been carried out all the same */
    public function __construct(
        string $message = '',
        ?\Throwable $previous = null,
        public readonly bool $outcomeUnknown = false,
    ) {
        parent::__construct($message, previous: $previous);
    }
}
