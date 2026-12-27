<?php

declare(strict_types=1);

namespace Linked\Http;

final readonly class Response
{
    public function __construct(
        public int $status,
        public string $body = '',
        /** The words after the status, if the protocol has them. */
        public string $reason = '',
    ) {}
}
