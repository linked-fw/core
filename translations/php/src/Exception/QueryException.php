<?php

declare(strict_types=1);

namespace Linked\Exception;

/** A query asks for something that does not exist, or that the wire format cannot say. */
class QueryException extends \LogicException implements LinkedException
{
    /** @internal what a message says when the outcome is unknown */
    public const MAYBE_DONE = '. It may have been carried out all the same.';

    /** @param bool $outcomeUnknown whether it is about a write, or a commit, that may have been carried out all the same */
    public function __construct(
        string $message = '',
        ?\Throwable $previous = null,
        /** @phpstan-readonly-allow-private-mutation */
        public bool $outcomeUnknown = false,
    ) {
        parent::__construct($message, previous: $previous);
    }

    /**
     * Puts right what the dataset said of the outcome: only the transaction that the query was in knows it.
     *
     * @internal
     */
    final public function settle(bool $isUnknown): void
    {
        $this->outcomeUnknown = $isUnknown;
        if (!$isUnknown) {
            $this->message = str_replace(self::MAYBE_DONE, '', $this->message);
        }
    }
}
