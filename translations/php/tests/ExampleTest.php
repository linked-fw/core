<?php

declare(strict_types=1);

namespace Linked\Tests;

use Linked\Tests\Http\Server;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/** The bookshop of the documentation, run as a program of its own against two data servers. */
final class ExampleTest extends TestCase
{
    private const BOOK = 'https://bookshop.example/data/book/1';

    #[Test]
    public function itRunsAndEachServerGetsItsOwn(): void
    {
        [$books, $customers] = [new Server(), new Server()];
        $book = self::BOOK;
        $books->answer(
            ['status' => 200, 'body' => '{"id":"' . $book . '","title":"North by Ferry"}'],
            ['status' => 200, 'body' => '[{"id":"' . $book . '","title":"North by Ferry","price":14.5,"published":{"__dt":"2024-03-01T00:00:00.000Z"},"author":{"id":"urn:moa","name":"Moa Berg"},"chapters":[{"id":"urn:a","title":"Harbour"},{"id":"urn:b","title":"Open sea"}]}]'],
            ['status' => 200, 'body' => '{"updated":[],"count":3}'],
        );
        $customers->answer(
            ['status' => 200, 'body' => '{"id":"https://bookshop.example/customer/7"}'],
            ['status' => 200, 'body' => '[{"id":"urn:7","name":"Quinn"},{"id":"urn:9","name":"Jinx"}]'],
        );

        [$output, $errors, $status] = self::program(['BOOKS_URL' => $books->url(), 'BOOKS_TOKEN' => 'for-books', 'CUSTOMERS_URL' => $customers->url()]);

        self::assertSame('', $errors);
        self::assertSame(0, $status);
        self::assertSame(<<<TEXT
            Added $book
            North by Ferry by Moa Berg, 2024, 14.50, 2 chapters
            2 on the list: Quinn, Jinx
            Book.isbn must match /^97[89][0-9]{10}\$/; "12-34" does not.
            Book.price must be greater than 0, not -1.
            Book.genre must be one of <https://bookshop.example/ont/Fiction>, <https://bookshop.example/ont/Poetry>, <https://bookshop.example/ont/Travel>.

            TEXT, $output);
        self::assertSame(['createQuery Bearer for-books', 'readQuery Bearer for-books', 'updateQuery Bearer for-books'], self::calls($books));
        self::assertSame(['updateQuery ', 'readQuery '], self::calls($customers));
        $report = (string) file_get_contents(\dirname(__DIR__) . '/docs/report.md');
        foreach (\array_slice(explode("\n", trim($output)), 1) as $line) {
            self::assertStringContainsString("\n$line\n", $report);
        }
        preg_match('/^```json\n(.*?)^```$/ms', $report, $json);
        self::assertJsonStringEqualsJsonString('{"args":[' . ($json[1] ?? '') . ']}', $books->requests()[1]['body'], 'The report shows what the select sends.');
        self::assertSame([['Book'], ['Customer']], [self::shapes($books), self::shapes($customers)]);
    }

    #[Test]
    public function itsOntologiesAndShapesGoToBothStoresOnce(): void
    {
        [$books, $customers] = [new Server(), new Server()];
        $environment = ['BOOKS_URL' => $books->url(), 'CUSTOMERS_URL' => $customers->url(), 'LINKED_SHAPE_GRAPH' => '', 'LINKED_ONTOLOGY_GRAPH' => ''];
        [$none, $done, $true] = [['status' => 200, 'body' => '[]'], ['status' => 200, 'body' => '{"graph":"urn:g","changed":true}'], ['status' => 200, 'body' => 'true']];
        $trial = [$none, $done, $done, $true, $done, $done];
        $books->answer($none, $none, ...$trial, ...[$done, $done, $none, $none, $done, $done, $done, $none, $none]);
        $customers->answer($none, $none, ...$trial, ...[$done, $none, $none, $done, $none, $none]);

        [$output, $errors, $status] = self::program($environment, 'sync.php');

        self::assertSame(['', 0], [$errors, $status]);
        self::assertSame(self::synced($books->url(), $customers->url()), $output);
        $graphs = static fn(Server $server) => array_values(array_filter(array_map(static fn(array $request) => preg_match('~"graph_create","graph":"([^"]+)"~', $request['body'], $match) === 1 ? $match[1] : null, $server->requests())));
        $trials = static fn(array $graphs) => \array_slice(array_values($graphs), 2);
        self::assertSame(['https://linked.cm/pkg/core/graph/ontology', 'https://linked.cm/pkg/bookshop/graph/ontology', 'https://linked.cm/pkg/core/graph/shapes', 'https://linked.cm/pkg/bookshop/graph/shapes', 'https://bookshop.example/graph/shapes'], $trials($graphs($books)));
        self::assertSame(['https://linked.cm/pkg/bookshop/graph/ontology', 'https://linked.cm/pkg/bookshop/graph/shapes'], $trials($graphs($customers)));

        $customers->answer('closed');
        $books->answer('closed');
        self::assertSame(1, self::program($environment, 'sync.php')[2]);
    }

    #[Test]
    public function itRunsAgainstTheServersInItsFolder(): void
    {
        $server = proc_open([\PHP_BINARY, \dirname(__DIR__) . '/examples/bookshop/server.php', '0', '0'], [1 => ['pipe', 'w']], $pipes);
        self::assertIsResource($server);
        try {
            [$books, $customers] = array_map(static fn() => explode(' ', trim((string) fgets($pipes[1])))[1] ?? '', [0, 1]);
            $environment = ['BOOKS_URL' => $books, 'CUSTOMERS_URL' => $customers, 'LINKED_SHAPE_GRAPH' => '', 'LINKED_ONTOLOGY_GRAPH' => ''];
            [$output, $errors, $status] = self::program($environment);
            self::assertSame(['', 0], [$errors, $status]);
            $report = (string) file_get_contents(\dirname(__DIR__) . '/docs/report.md');
            foreach (\array_slice(explode("\n", trim($output)), 1) as $line) {
                self::assertStringContainsString("\n$line\n", $report);
            }
            self::assertSame([self::synced($books, $customers), '', 0], self::program($environment, 'sync.php'));
        } finally {
            proc_terminate($server);
            proc_close($server);
        }
    }

    #[Test]
    public function withoutAServerItSaysHowToStartOne(): void
    {
        [$output, $errors, $status] = self::program(['BOOKS_URL' => Server::closed()]);

        self::assertSame(['', 1], [$output, $status]);
        self::assertStringContainsString('php examples/bookshop/server.php', $errors);
        self::assertStringNotContainsString('Stack trace', $errors);
    }

    /**
     * @param array<string, string> $environment
     *
     * @return array{string, string, int} what it wrote, the errors, and how it ended
     */
    private static function program(array $environment, string $file = 'run.php'): array
    {
        $program = proc_open([\PHP_BINARY, '-d', 'display_errors=stderr', \dirname(__DIR__) . '/examples/bookshop/' . $file], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, env_vars: [...getenv(), ...$environment]);
        self::assertIsResource($program);
        $output = [(string) stream_get_contents($pipes[1]), (string) stream_get_contents($pipes[2])];

        return [...$output, proc_close($program)];
    }

    private static function synced(string $books, string $customers): string
    {
        return implode('', array_map(
            static fn(string $what) => "RemoteDataset $books: $what of @_linked/core, bookshop\nRemoteDataset $customers: $what of bookshop\n",
            ['ontologies', 'shapes'],
        ));
    }

    /** @return list<string> each with its token */
    private static function calls(Server $server): array
    {
        return array_map(static fn(array $request) => basename($request['path']) . ' ' . ($request['headers']['authorization'] ?? ''), $server->requests());
    }

    /** @return list<string> the shapes of the queries it got */
    private static function shapes(Server $server): array
    {
        $shapes = array_map(static fn(array $request) => preg_match('~^\{"args":\[\{"v":"1\.10",(?:"op":"\w+",)?"shape":"https://linked\.cm/shape/bookshop/(\w+)"~', $request['body'], $match) === 1 ? $match[1] : $request['body'], $server->requests());

        return array_values(array_unique($shapes));
    }
}
