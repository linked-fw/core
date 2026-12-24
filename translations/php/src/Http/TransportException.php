<?php

declare(strict_types=1);

namespace Linked\Http;

/** There was no complete answer. The message says why, and has nothing of the request in it. */
final class TransportException extends \RuntimeException
{
    /**
     * @param bool $wasSent  whether the request, or a part of it, may have reached the server
     * @param bool $brokeOff whether an answer had begun
     */
    public function __construct(string $message, public readonly bool $wasSent = true, public readonly bool $brokeOff = false)
    {
        parent::__construct($message);
    }
}
