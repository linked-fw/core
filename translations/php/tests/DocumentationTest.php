<?php

declare(strict_types=1);

namespace Linked\Tests;

use Linked\LinkedStorage;
use Linked\Shapes;
use Linked\Testing\RecordingDataset;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\RunInSeparateProcess;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/**
 * The code in the documentation. A block that starts with the name of a file is a part of that file. The others are
 * run one after the other, after the start-up of the bookshop, and what one prints is the block without code
 * behind it.
 */
final class DocumentationTest extends TestCase
{
    /** @return iterable<string, array{string}> */
    public static function documents(): iterable
    {
        yield 'README' => ['README.md'];
        yield 'report' => ['docs/report.md'];
    }

    #[Test]
    #[DataProvider('documents')]
    #[RunInSeparateProcess]
    public function itsCodeIsRealCode(string $document): void
    {
        // Those of the other tests are registered at start-up.
        $warnings = [];
        set_error_handler(static function (int $level, string $message) use (&$warnings): bool {
            $warnings[] = $message;

            return true;
        }, \E_USER_WARNING);
        try {
            Shapes::with([], static fn() => self::follow($document));
        } finally {
            restore_error_handler();
        }
        // The dataset for tests finds nothing when it is asked, so to the sync of ontologies it is one that does not infer.
        self::assertSame([], preg_grep('/^The store does not infer/', $warnings, \PREG_GREP_INVERT));
    }

    private static function follow(string $document): void
    {
        require self::path('examples/bookshop/bootstrap.php');
        LinkedStorage::reset();
        LinkedStorage::setDefaultDataset(new RecordingDataset());

        $imports = '';
        $printed = '';
        $variables = [];
        foreach (self::blocks($document) as [$language, $code]) {
            if ($language === 'php' && preg_match('~^// (examples/\S+)\n(.*)$~Ds', $code, $match) === 1) {
                self::assertStringContainsString($match[2], (string) file_get_contents(self::path($match[1])), 'It is not in ' . $match[1]);
            } elseif (str_starts_with($code, '<?php')) {
                $printed = self::runAlone($code);
            } elseif ($language === 'php') {
                preg_match_all('/^use [^;(]+;$/m', $code, $uses);
                $imports .= implode("\n", $uses[0]) . "\n";
                [$printed, $variables] = self::evaluate($imports . str_replace($uses[0], '', $code), $variables);
            } elseif ($printed !== '' && \in_array($language, ['json', 'text'], true)) {
                $language === 'json' ? self::assertJsonStringEqualsJsonString($code, $printed) : self::assertSame(trim($code), trim($printed));
                $printed = '';
            }
        }
    }

    #[Test]
    public function theConfigurationFileIsThatOfTheExample(): void
    {
        self::assertStringContainsString("```json\n" . file_get_contents(self::path('examples/bookshop/datasets.json')) . '```', (string) file_get_contents(self::path('README.md')));
    }

    #[Test]
    public function everyLinkInADocumentLeadsSomewhere(): void
    {
        foreach (['README.md', 'FEATURES.md', 'docs/report.md'] as $document) {
            $text = (string) file_get_contents(self::path($document));
            preg_match_all('/^#+ (.+)$/m', $text, $headings);
            $anchors = array_map(static fn(string $heading) => '#' . str_replace(' ', '-', (string) preg_replace('/[^\w\s-]/u', '', mb_strtolower($heading))), $headings[1]);
            preg_match_all('/\]\(([^)\s]+)\)/', $text, $links);
            foreach ($links[1] as $link) {
                self::assertTrue(str_starts_with($link, 'https://') || \in_array($link, $anchors, true) || file_exists(\dirname(self::path($document)) . '/' . $link), "$document: $link");
            }
        }
    }

    /**
     * @param array<string, mixed> $variables what the blocks before it left
     *
     * @return array{string, array<string, mixed>}
     */
    private static function evaluate(string $code, array $variables): array
    {
        $run = static function (string $__code, array $__variables): array {
            extract($__variables);
            eval($__code);

            return array_diff_key(get_defined_vars(), ['__code' => 0, '__variables' => 0]);
        };
        ob_start();
        try {
            $variables = $run($code, $variables);
        } catch (\Throwable $error) {
            self::fail($error::class . ': ' . $error->getMessage() . "\nin:\n" . $code);
        } finally {
            $printed = (string) ob_get_clean();
        }

        /** @var array<string, mixed> $variables */
        return [$printed, $variables];
    }

    /** A whole program, run in a folder of its own that has the library as Composer puts it. */
    private static function runAlone(string $code): string
    {
        $folder = sys_get_temp_dir() . '/linked-readme-' . bin2hex(random_bytes(6));
        mkdir($folder);
        symlink(self::path('vendor'), $folder . '/vendor');
        file_put_contents($folder . '/program.php', $code);
        try {
            $process = proc_open([\PHP_BINARY, $folder . '/program.php'], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes);
            self::assertIsResource($process);
            [$output, $errors] = [stream_get_contents($pipes[1]), stream_get_contents($pipes[2])];
            self::assertSame(['', 0], [$errors, proc_close($process)], (string) $output);
        } finally {
            array_map(unlink(...), [$folder . '/program.php', $folder . '/vendor']);
            rmdir($folder);
        }

        return (string) $output;
    }

    /** @return list<array{string, string}> the language and the text of each block */
    private static function blocks(string $document): array
    {
        preg_match_all('/^```(\w+)\n(.*?)^```$/ms', (string) file_get_contents(self::path($document)), $blocks, \PREG_SET_ORDER);

        return array_map(static fn(array $block) => [$block[1], $block[2]], $blocks);
    }

    private static function path(string $file): string
    {
        return \dirname(__DIR__) . '/' . $file;
    }
}
