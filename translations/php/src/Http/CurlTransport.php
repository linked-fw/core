<?php

declare(strict_types=1);

namespace Linked\Http;

/**
 * HTTP with the curl extension. Each request has a connection of its own: curl sends a request again, also one that
 * writes, when a connection that was open breaks before the answer.
 */
final class CurlTransport implements Transport
{
    /**
     * @param float $timeout        seconds for a whole request
     * @param float $connectTimeout seconds of it to connect
     * @param int   $maxBytes       how long an answer may be
     */
    public function __construct(
        private readonly float $timeout = 30.0,
        private readonly float $connectTimeout = 5.0,
        private readonly int $maxBytes = 64 * 1024 * 1024,
    ) {
        if ($timeout <= 0 || $connectTimeout <= 0 || $maxBytes < 1) {
            throw new \InvalidArgumentException('The timeouts and the length of an answer have to be more than 0.');
        }
        if (!\extension_loaded('curl')) {
            throw new \LogicException('The curl extension is not loaded. Enable it, or give a Psr18Transport with an HTTP client of your own.');
        }
    }

    public function post(string $url, #[\SensitiveParameter] array $headers, string $body): Response
    {
        $reason = $answer = '';
        $isTooLong = $hasHeaders = false;
        $handle = curl_init() ?: throw new TransportException('curl does not start');
        curl_setopt_array($handle, [
            \CURLOPT_URL => $url !== '' ? $url : throw new \InvalidArgumentException('A request needs an address.'),
            \CURLOPT_PROTOCOLS => \CURLPROTO_HTTP | \CURLPROTO_HTTPS,
            \CURLOPT_FRESH_CONNECT => true,
            \CURLOPT_FORBID_REUSE => true,
            \CURLOPT_POST => true,
            \CURLOPT_POSTFIELDS => $body,
            // Without a wait for "100 Continue" before a long body.
            \CURLOPT_HTTPHEADER => ['Expect:', ...array_map(// curl leaves out a header that ends after the colon.
                static fn(string $name, string $value) => $value === '' ? $name . ';' : $name . ': ' . $value,
                array_keys($headers),
                $headers
            )],
            \CURLOPT_FOLLOWLOCATION => false,
            \CURLOPT_SSL_VERIFYPEER => true,
            \CURLOPT_SSL_VERIFYHOST => 2,
            \CURLOPT_TIMEOUT_MS => (int) ceil($this->timeout * 1000),
            \CURLOPT_CONNECTTIMEOUT_MS => (int) ceil($this->connectTimeout * 1000),
            \CURLOPT_NOSIGNAL => true,
            \CURLOPT_HEADERFUNCTION => static function (\CurlHandle $handle, string $line) use (&$reason, &$hasHeaders): int {
                if (preg_match('~^HTTP/\S+ \d+ ?(.*)$~s', $line, $match) === 1) {
                    $reason = trim($match[1]);
                }
                $hasHeaders = $line === "\r\n" || $line === "\n";

                return \strlen($line);
            },
            \CURLOPT_WRITEFUNCTION => function (\CurlHandle $handle, string $part) use (&$answer, &$isTooLong): int {
                $answer .= $part;
                $isTooLong = \strlen($answer) > $this->maxBytes;

                return $isTooLong ? 0 : \strlen($part);
            },
        ]);
        $isDone = curl_exec($handle);
        $error = curl_error($handle);
        $status = curl_getinfo($handle, \CURLINFO_RESPONSE_CODE);
        if ($isDone === false) {
            throw $isTooLong
                ? new TransportException(\sprintf('the answer is longer than %d bytes', $this->maxBytes))
                : new TransportException($error, wasSent: curl_getinfo($handle, \CURLINFO_PRETRANSFER_TIME) > 0, brokeOff: $status > 0);
        }

        // curl takes a connection that is closed between two headers for an answer without a body.
        if (!$hasHeaders) {
            throw new TransportException('the connection was closed in the middle of the headers');
        }

        return new Response($status, $answer, $reason);
    }
}
