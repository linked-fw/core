<?php

declare(strict_types=1);

namespace Linked\Tests;

use Linked\Dataset;
use Linked\DatasetsConfig;
use Linked\Exception\DatasetsConfigException;
use Linked\RemoteDataset;
use Linked\Testing\RecordingDataset;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

final class DatasetsConfigTest extends TestCase
{
    private const FILE = <<<'JSON'
        {
          "_note": "the stores of the test",
          "datasets": {
            "main": {
              "store": "@_linked/server/shapes/quadstores/RemoteDataset",
              "config": { "url": "${DATA_URL:-http://localhost:3000}", "token": "${DATA_TOKEN}" }
            },
            "archive": { "store": "acme/archive", "config": { "path": "./archive" } }
          }
        }
        JSON;

    #[Test]
    public function theStoresAreMadeByTheirNames(): void
    {
        $given = [];
        $archive = new RecordingDataset();
        $stores = DatasetsConfig::parse(self::FILE, ['DATA_TOKEN' => 'secret-1'])->loadStores([
            'acme/archive' => static function (array $config, string $alias) use (&$given, $archive): Dataset {
                $given = [$alias, $config];

                return $archive;
            },
        ]);

        self::assertSame(['main', 'archive'], array_keys($stores));
        self::assertSame('RemoteDataset http://localhost:3000', (string) ($stores['main'] instanceof RemoteDataset ? $stores['main'] : ''));
        self::assertSame($archive, $stores['archive']);
        self::assertSame(['archive', ['path' => './archive']], $given);
    }

    #[Test]
    public function theStoreOfTheLibraryCanBeMadeInAnotherWay(): void
    {
        $mine = new RecordingDataset();
        $stores = DatasetsConfig::parse('{"datasets":{"main":{"store":"@_linked/server/shapes/quadstores/RemoteDataset"}}}')
            ->loadStores([RemoteDataset::STORE => static fn() => $mine]);

        self::assertSame(['main' => $mine], $stores);
    }

    #[Test]
    public function aNameIsLookedUpAndNeverLoaded(): void
    {
        $this->expectException(DatasetsConfigException::class);
        $this->expectExceptionMessage('loadStores: alias "main" (Linked\Testing\RecordingDataset): there is no store of that name.');

        DatasetsConfig::parse('{"datasets":{"main":{"store":"Linked\\\\Testing\\\\RecordingDataset"}}}')->loadStores();
    }

    #[Test]
    public function anErrorOfAStoreSaysWhichItIsAndNotItsToken(): void
    {
        $config = DatasetsConfig::parse('{"datasets":{"main":{"store":"@_linked/server/shapes/quadstores/RemoteDataset","config":{"url":"ftp://x","token":"${T}"}}}}', ['T' => 'secret-1']);
        try {
            $config->loadStores();
            self::fail('The address is none.');
        } catch (DatasetsConfigException $error) {
            self::assertStringStartsWith('loadStores: alias "main" (@_linked/server/shapes/quadstores/RemoteDataset): The address of a data server', $error->getMessage());
            self::assertInstanceOf(\InvalidArgumentException::class, $error->getPrevious());
            self::assertStringNotContainsString('secret-1', print_r($error->getTrace(), true) . $error->getPrevious());
        }
        self::assertStringNotContainsString('secret-1', print_r($config, true));
        self::assertSame('secret-1', $config->toArray()['datasets']['main']['config']['token'] ?? null);
    }

    #[Test]
    public function settingsThatNothingReadsAreMentioned(): void
    {
        $warnings = [];
        set_error_handler(static function (int $level, string $message) use (&$warnings): bool {
            $warnings[] = $message;

            return true;
        }, \E_USER_WARNING);
        try {
            DatasetsConfig::parse('{"datasets":{"main":{"store":"x","graphs":{},"config":{"shapeGraph":"default"}},"other":{"store":"x"}}}')
                ->loadStores(['x' => static fn() => new RecordingDataset()]);
        } finally {
            restore_error_handler();
        }

        self::assertSame(['The datasets config has graphs and config.shapeGraph at "main", which nothing reads: named graphs are not set per store.'], $warnings);
    }

    #[Test]
    public function variablesComeFromTheEnvironment(): void
    {
        $_ENV['LINKED_TEST_FROM_ENV'] = 'a';
        putenv('LINKED_TEST_FROM_PROCESS=b');
        try {
            $config = DatasetsConfig::parse('{"datasets":{},"x":"${LINKED_TEST_FROM_ENV}${LINKED_TEST_FROM_PROCESS}"}');
        } finally {
            unset($_ENV['LINKED_TEST_FROM_ENV']);
            putenv('LINKED_TEST_FROM_PROCESS');
        }

        self::assertSame('ab', $config->toArray()['x'] ?? null);
    }

    #[Test]
    public function aFileIsRead(): void
    {
        $file = tempnam(sys_get_temp_dir(), 'linked');
        self::assertIsString($file);
        try {
            file_put_contents($file, self::FILE);
            self::assertSame(['main', 'archive'], array_keys(DatasetsConfig::fromFile($file, ['DATA_TOKEN' => 'x'])->toArray()['datasets']));
            file_put_contents($file, '{"datasets":');
            $this->expectExceptionMessage('Invalid datasets config: it is no JSON. Syntax error');
            DatasetsConfig::fromFile($file);
        } finally {
            unlink($file);
        }
    }

    #[Test]
    public function aFileThatIsNotThereIsNamed(): void
    {
        $this->expectException(DatasetsConfigException::class);
        $this->expectExceptionMessage('There is no datasets config to read at "/nowhere/datasets.json".');

        DatasetsConfig::fromFile('/nowhere/datasets.json');
    }
}
