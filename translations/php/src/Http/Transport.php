<?php

declare(strict_types=1);

namespace Linked\Http;

/**
 * Sends one request, once: it does not follow a redirect, does not try again, and checks the certificate of
 * the server.
 */
interface Transport
{
    /**
     * @param array<string, string> $headers they have the token in them: keep them out of messages and logs
     *
     * @throws TransportException when there is no complete answer; any status is an answer
     */
    public function post(string $url, #[\SensitiveParameter] array $headers, string $body): Response;
}
