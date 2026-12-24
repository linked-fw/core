<?php

declare(strict_types=1);

namespace Linked\Http;

use Psr\Http\Client\ClientExceptionInterface;
use Psr\Http\Client\ClientInterface;
use Psr\Http\Message\RequestFactoryInterface;
use Psr\Http\Message\StreamFactoryInterface;

/**
 * HTTP with a PSR-18 client of the application. Its timeouts, its proxy and its certificates are what you set
 * on it. Turn off redirects and retries, also
 * those for a connection that breaks: a client that follows a redirect sends the token along, and one that tries
 * again may write twice.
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
        // What is thrown is not passed on as the previous one: it holds the request, and that has the token.
        try {
            $response = $this->client->sendRequest($request);
        } catch (ClientExceptionInterface|\RuntimeException $error) {
            throw new TransportException($error->getMessage());
        }
        try {
            return new Response($response->getStatusCode(), (string) $response->getBody(), $response->getReasonPhrase());
        } catch (\RuntimeException $error) {
            throw new TransportException($error->getMessage(), brokeOff: true);
        }
    }
}
