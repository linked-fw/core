<?php

declare(strict_types=1);

/*
 * An HTTP server for the tests, in a process of its own: `php server.php [certificate.pem]`. It writes its port
 * and then reads one command per line: a list of answers to give, one for each request, or "log" for the
 * requests it got since then.
 *
 * An answer has a `status`, `headers` and a `body`; "closed" cuts the connection; "closed-in-headers" does so within those of the answer; "silent" says nothing.
 */

$certificate = $argv[1] ?? null;
$context = stream_context_create($certificate === null ? [] : ['ssl' => ['local_cert' => $certificate]]);
$listener = stream_socket_server('tcp://127.0.0.1:0', context: $context) ?: exit(1);
echo substr((string) strrchr((string) stream_socket_get_name($listener, false), ':'), 1), "\n";

$answers = $log = [];
/** @var array<int, resource> $connections */
$connections = [];
/** @var array<int, string> $buffers what came over each connection so far */
$buffers = [];
$phrases = [200 => 'OK', 201 => 'Created', 204 => 'No Content', 302 => 'Found', 307 => 'Temporary Redirect', 400 => 'Bad Request', 401 => 'Unauthorized', 403 => 'Forbidden', 404 => 'Not Found', 408 => 'Request Timeout', 409 => 'Conflict', 500 => 'Internal Server Error', 501 => 'Not Implemented', 502 => 'Bad Gateway', 503 => 'Service Unavailable', 504 => 'Gateway Timeout', 520 => 'unknown', 524 => 'A Timeout Occurred'];

while (true) {
    $ready = [\STDIN, $listener, ...$connections];
    $none = null;
    if (stream_select($ready, $none, $none, null) === false) {
        exit(1);
    }
    foreach ($ready as $stream) {
        if ($stream === \STDIN) {
            $line = fgets(\STDIN);
            if ($line === false) {
                exit(0);
            }
            if (trim($line) === 'log') {
                echo base64_encode(serialize($log)), "\n";
            } else {
                /** @var list<array{status: int, headers?: array<string, string>, body?: string, length?: int}|'closed'|'closed-in-headers'|'silent'> $answers */
                $answers = unserialize(base64_decode(trim($line), true) ?: '', ['allowed_classes' => false]);
                $log = [];
                echo "ready\n";
            }

            continue;
        }
        if ($stream === $listener) {
            $connection = stream_socket_accept($listener);
            if ($connection !== false && ($certificate === null || @stream_socket_enable_crypto($connection, true, \STREAM_CRYPTO_METHOD_TLS_SERVER) === true)) {
                $connections[(int) $connection] = $connection;
                $buffers[(int) $connection] = '';
            }

            continue;
        }
        $id = (int) $stream;
        $part = fread($stream, 65536);
        $buffers[$id] .= $part;
        [$head, $body] = explode("\r\n\r\n", $buffers[$id], 2) + ['', null];
        if ($body !== null) {
            $lines = explode("\r\n", $head);
            [$method, $path, $protocol] = explode(' ', array_shift($lines), 3);
            $headers = [];
            foreach ($lines as $header) {
                [$name, $value] = explode(':', $header, 2);
                $headers[strtolower($name)] = trim($value);
            }
            if (\strlen($body) >= (int) ($headers['content-length'] ?? 0)) {
                $log[] = ['method' => $method, 'path' => $path, 'protocol' => $protocol, 'headers' => $headers, 'body' => $body];
                $buffers[$id] = '';
                $answer = array_shift($answers) ?? ['status' => 500, 'body' => 'No answer is left for this request.'];
                if ($answer === 'silent') {
                    continue;
                }
                if ($answer === 'closed-in-headers') {
                    fwrite($stream, "HTTP/1.1 200 OK\r\ncontent-len");
                } elseif ($answer !== 'closed') {
                    $text = $answer['body'] ?? '';
                    $lines = ['HTTP/1.1 ' . $answer['status'] . ' ' . $phrases[$answer['status']], 'content-length: ' . ($answer['length'] ?? \strlen($text))];
                    foreach (($answer['headers'] ?? []) + ['content-type' => 'application/json'] as $name => $value) {
                        $lines[] = $name . ': ' . $value;
                    }
                    fwrite($stream, implode("\r\n", $lines) . "\r\n\r\n" . $text);
                    if (!isset($answer['length'])) {
                        continue;
                    }
                }
                $part = '';
            }
        }
        if ($part === '' || $part === false) {
            fclose($stream);
            unset($connections[$id], $buffers[$id]);
        }
    }
}
