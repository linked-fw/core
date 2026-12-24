<?php

declare(strict_types=1);

namespace Linked\Http;

use Psr\Http\Client\ClientExceptionInterface;
use Psr\Http\Client\ClientInterface;
use Psr\Http\Message\RequestFactoryInterface;
use Psr\Http\Message\StreamFactoryInterface;
use Psr\Http\Message\StreamInterface;
use Symfony\Component\HttpClient\Psr18Client;

/**
 * HTTP with a PSR-18 client of the application. Its timeouts, its proxy and its certificates are what you set
 * on it. That of Symfony follows redirects, which is turned off here. In any other, turn off yourself what follows a
 * redirect, since that sends the query and the token on to another server, and what tries again, also when a
 * connection breaks, since that may write twice.
 */
final readonly class Psr18Transport implements Transport
{
    private ClientInterface $client;

    /** @param int $maxBytes how long an answer may be */
    public function __construct(
        ClientInterface $client,
        private RequestFactoryInterface $requests,
        private StreamFactoryInterface $streams,
        private int $maxBytes = 64 * 1024 * 1024,
    ) {
        if ($maxBytes < 1) {
            throw new \InvalidArgumentException('The length of an answer has to be more than 0.');
        }
        $this->client = $client instanceof Psr18Client ? $client->withOptions(['max_redirects' => 0]) : $client;
    }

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
            return new Response($response->getStatusCode(), $this->read($response->getBody()), $response->getReasonPhrase());
        } catch (TransportException $error) {
            throw $error;
        } catch (\RuntimeException $error) {
            throw new TransportException($error->getMessage(), brokeOff: true);
        }
    }

    private function read(StreamInterface $body): string
    {
        if ($body->isSeekable()) {
            $body->rewind();
        }
        $answer = '';
        while (!$body->eof()) {
            $answer .= $body->read(65536);
            if (\strlen($answer) > $this->maxBytes) {
                throw new TransportException(\sprintf('the answer is longer than %d bytes', $this->maxBytes));
            }
        }

        return $answer;
    }
}
