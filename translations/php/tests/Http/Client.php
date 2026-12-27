<?php

declare(strict_types=1);

namespace Linked\Tests\Http;

use Linked\Http\CurlTransport;
use Linked\Http\TransportException;
use Nyholm\Psr7\Response;
use Psr\Http\Client\ClientInterface;
use Psr\Http\Client\NetworkExceptionInterface;
use Psr\Http\Message\RequestInterface;
use Psr\Http\Message\ResponseInterface;

/** A PSR-18 client, as an application has one. */
final class Client implements ClientInterface
{
    public function sendRequest(RequestInterface $request): ResponseInterface
    {
        $headers = [];
        foreach ($request->getHeaders() as $name => $values) {
            $headers[(string) $name] = implode(', ', $values);
        }
        try {
            $response = (new CurlTransport())->post((string) $request->getUri(), $headers, (string) $request->getBody());
        } catch (TransportException $error) {
            throw new class ($error->getMessage(), $request) extends \RuntimeException implements NetworkExceptionInterface {
                public function __construct(string $message, private readonly RequestInterface $request)
                {
                    parent::__construct($message);
                }

                public function getRequest(): RequestInterface
                {
                    return $this->request;
                }
            };
        }

        return new Response($response->status, [], $response->body, '1.1', $response->reason);
    }
}
