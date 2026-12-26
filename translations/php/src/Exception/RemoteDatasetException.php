<?php

declare(strict_types=1);

namespace Linked\Exception;

/** A data server refused a query, or answered something that is no answer. */
class RemoteDatasetException extends QueryException
{
    /**
     * @param string      $url            the address of the server, as the dataset has it
     * @param int         $status         the HTTP status; 0 when there was no answer
     * @param string|null $errorCode      what the server calls the problem, if it says: 'transaction-unknown'
     * @param string|null $detail         what the server says of it, in its own words
     * @param bool        $outcomeUnknown whether it was a write that may have been carried out all the same
     */
    public function __construct(
        string $message,
        public readonly string $url,
        public readonly int $status,
        public readonly ?string $errorCode = null,
        public readonly ?string $detail = null,
        bool $outcomeUnknown = false,
    ) {
        parent::__construct($message, outcomeUnknown: $outcomeUnknown);
    }
}
