<?php

declare(strict_types=1);

namespace Linked\Tests\Contract;

use Linked\Tests\Contract;
use Linked\Wire;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/** The contract in the repository is the one this library was written for. */
final class ContractTest extends TestCase
{
    #[Test]
    public function the_lock_names_this_contract(): void
    {
        $lock = json_decode((string) file_get_contents(__DIR__ . '/../../contract.lock.json'), true, flags: \JSON_THROW_ON_ERROR);
        $version = Contract::read('version.json');

        self::assertSame(
            ['contractVersion' => $version['contractVersion'], 'digest' => $version['digest']],
            $lock,
            'The contract has changed. Bring the cases up to date, then write its version and digest to contract.lock.json.',
        );
        self::assertSame($version['wireVersion'], Wire::VERSION);
    }

    #[Test]
    public function the_digest_is_that_of_the_files(): void
    {
        self::assertSame(Contract::read('version.json')['digest'], self::digest(Contract::directory()));
    }

    #[Test]
    public function every_feature_has_a_row(): void
    {
        $features = [];
        $data = Contract::read('features.json');
        self::assertIsArray($data['features']);
        foreach ($data['features'] as $feature) {
            self::assertIsArray($feature);
            $features[] = $feature['id'];
        }
        preg_match_all('/^\| ([a-z][a-z.-]*) \| (done|todo) \| .*\|$/m', (string) file_get_contents(__DIR__ . '/../../FEATURES.md'), $rows);

        self::assertSame($features, $rows[1], 'FEATURES.md has to have one row for each feature, in the order of features.json.');
    }

    #[Test]
    public function every_file_that_a_row_links_to_is_there(): void
    {
        preg_match_all('/\]\(([^)]+)\)/', (string) file_get_contents(__DIR__ . '/../../FEATURES.md'), $links);
        self::assertNotSame([], $links[1]);
        foreach (array_unique($links[1]) as $link) {
            self::assertFileExists(__DIR__ . '/../../' . $link);
        }
    }

    /** SHA-256 over `path\nsha256\n` of every file, except the version and what is written for people. */
    private static function digest(string $directory): string
    {
        $files = [];
        $all = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($directory, \FilesystemIterator::SKIP_DOTS));
        foreach ($all as $file) {
            \assert($file instanceof \SplFileInfo);
            $path = str_replace(\DIRECTORY_SEPARATOR, '/', substr($file->getPathname(), \strlen($directory) + 1));
            if ($path !== 'version.json' && !str_ends_with($path, '.md') && preg_match('~(^|/)\.~', $path) !== 1) {
                $files[$path] = $path . "\n" . hash_file('sha256', $file->getPathname()) . "\n";
            }
        }
        ksort($files, \SORT_STRING);

        return hash('sha256', implode('', $files));
    }
}
