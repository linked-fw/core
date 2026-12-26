<?php

declare(strict_types=1);

namespace Linked\Tests\Http;

/**
 * An HTTP server on this machine that gives the answers it is told to, and tells what it was asked.
 *
 * @phpstan-type Answer array{status: int, headers?: array<string, string>, body?: string, length?: int}|'closed'|'closed-in-headers'|'silent'
 * @phpstan-type Request array{method: string, path: string, protocol: string, headers: array<string, string>, body: string}
 */
final class Server
{
    /** @var resource */
    private $process;

    /** @var array<int, resource> */
    private array $pipes;

    private readonly int $port;

    /** @param string|null $certificate a file with a certificate and its key, for HTTPS */
    public function __construct(private readonly ?string $certificate = null)
    {
        $process = proc_open([\PHP_BINARY, __DIR__ . '/server.php', ...$certificate === null ? [] : [$certificate]], [['pipe', 'r'], ['pipe', 'w'], \STDERR], $pipes);
        $this->process = $process !== false ? $process : throw new \RuntimeException('The server does not start.');
        /** @var array<int, resource> $pipes */
        $this->pipes = $pipes;
        $this->port = (int) fgets($this->pipes[1]);
    }

    public function __destruct()
    {
        array_map(fclose(...), $this->pipes);
        proc_close($this->process);
    }

    public function url(): string
    {
        return ($this->certificate === null ? 'http' : 'https') . '://127.0.0.1:' . $this->port;
    }

    /**
     * What to answer from now on, and forget what was asked.
     *
     * @param Answer ...$answers
     */
    public function answer(array|string ...$answers): void
    {
        $this->command(base64_encode(serialize(array_values($answers))));
    }

    /** @return list<Request> what it was asked since {@see answer()} */
    public function requests(): array
    {
        /** @var list<Request> */
        return unserialize(base64_decode($this->command('log'), true) ?: '', ['allowed_classes' => false]);
    }

    /** An address of this machine where nothing listens. */
    public static function closed(): string
    {
        $socket = stream_socket_server('tcp://127.0.0.1:0');
        \assert($socket !== false);
        $address = (string) stream_socket_get_name($socket, false);
        fclose($socket);

        return 'http://' . $address;
    }

    private function command(string $line): string
    {
        fwrite($this->pipes[0], $line . "\n");

        return (string) fgets($this->pipes[1]);
    }
}
