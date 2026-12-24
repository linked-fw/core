<?php

declare(strict_types=1);

namespace Linked\Http;

use Psr\Http\Client\ClientExceptionInterface;
use Psr\Http\Client\ClientInterface;
use Psr\Http\Message\RequestFactoryInterface;
use Psr\Http\Message\StreamFactoryInterface;

/**
 * HTTP with a PSR-18 client of the application. Its timeouts, its proxy and its certificates are what you set
 * on it. Turn off redirects and retries: a client that follows a redirect would send the token along.
 */
final readonly class Psr18Transport implements Transport
{
    public function __construct(
        private ClientInterface $client,
        private RequestFactoryInterface $requests,
        private StreamFactoryInterface $streams,
    ) {}

    public function post(string $url, #[\SensitiveParameter] array $headers, string $body): Response
    {
        $request = $this->requests->createRequest('POST', $url)->withBody($this->streams->createStream($body));
        foreach ($headers as $name => $value) {
            $request = $request->withHeader($name, $value);
        }
        try {
            $response = $this->client->sendRequest($request);

            return new Response($response->getStatusCode(), (string) $response->getBody(), $response->getReasonPhrase());
        } catch (ClientExceptionInterface|\RuntimeException $error) {
            // Not as the previous one: it holds the request, and that has the token.
            throw new TransportException($error->getMessage());
        }
    }
}
