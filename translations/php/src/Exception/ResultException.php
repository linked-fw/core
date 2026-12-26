<?php

declare(strict_types=1);

namespace Linked\Exception;

/** An answer that does not fit the query, or a field read from a row that has none of that name. */
final class ResultException extends QueryException
{
    /** @param string $field the field it is about, after those it is in: `knows.name`; empty for the answer as a whole */
    public function __construct(string $message, public readonly string $field = '')
    {
        parent::__construct($message);
    }
}
