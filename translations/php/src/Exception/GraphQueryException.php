<?php

declare(strict_types=1);

namespace Linked\Exception;

/** A dataset does not do what a query on a whole graph asks. */
final class GraphQueryException extends QueryException
{
    /** @param string $errorCode 'unsupported-query-kind', 'graph-not-registered', 'graph-name-read-only' or 'graph-exists' */
    public function __construct(
        string $message,
        public readonly string $errorCode,
        public readonly string $graph,
        ?\Throwable $previous = null,
    ) {
        parent::__construct($message, previous: $previous);
    }
}
