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

    /**
     * @param array<string, string> $environment
     *
     * @return array{string, string, int} what it wrote, the errors, and how it ended
     */
    private static function program(array $environment): array
    {
        $program = proc_open([\PHP_BINARY, '-d', 'display_errors=stderr', \dirname(__DIR__) . '/examples/bookshop/run.php'], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes, env_vars: [...getenv(), ...$environment]);
        self::assertIsResource($program);
        $output = [(string) stream_get_contents($pipes[1]), (string) stream_get_contents($pipes[2])];

        return [...$output, proc_close($program)];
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
