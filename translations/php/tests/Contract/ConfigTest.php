<?php

declare(strict_types=1);

namespace Linked\Tests\Contract;

use Linked\DatasetsConfig;
use Linked\Exception\DatasetsConfigException;
use Linked\Exception\ShapeException;
use Linked\GraphTargets;
use Linked\Tests\Contract;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/**
 * The file that names the stores: what is read from it, and what is refused.
 *
 * @phpstan-type ConfigCase array{env: array<string, string>, file: mixed, result?: array<string, mixed>, error?: array{message: string}}
 */
final class ConfigTest extends TestCase
{
    /** @return iterable<string, array{array<mixed>}> those with a file */
    public static function files(): iterable
    {
        foreach (Contract::provide('config') as $id => [$case]) {
            if ($case === [] || \array_key_exists('file', $case)) {
                yield $id => [$case];
            }
        }
    }

    /** @param ConfigCase|array{} $case */
    #[Test]
    #[DataProvider('files')]
    public function theFileIsReadLikeCoreReadsIt(array $case): void
    {
        if ($case === []) {
            self::markTestSkipped('The contract of contract.lock.json has no such cases yet.');
        }
        // An empty object is no empty list, so it is read again as it stands.
        $json = self::fileOf($case);
        if (isset($case['error'])) {
            $this->expectException(DatasetsConfigException::class);
            $this->expectExceptionMessageMatches('/^' . preg_quote($case['error']['message'], '/') . '$/D');
        }

        $config = DatasetsConfig::parse($json, $case['env']);

        self::assertSame($case['result'] ?? null, $config->toArray());
    }

    /** @return iterable<string, array{array<mixed>}> */
    public static function targets(): iterable
    {
        foreach (Contract::provide('config') as $id => [$case]) {
            if ($case === [] || !\array_key_exists('file', $case)) {
                yield $id => [$case];
            }
        }
    }

    /** @param array{env: array<string, string>, result?: array<string, string>, error?: array{message: string}}|array{} $case */
    #[Test]
    #[DataProvider('targets')]
    public function theEnvironmentSaysWhichGraphsShapesGoTo(array $case): void
    {
        if ($case === []) {
            self::markTestSkipped('The contract of contract.lock.json has no such cases yet.');
        }
        if (isset($case['error'])) {
            $this->expectException(ShapeException::class);
            $this->expectExceptionMessageMatches('/^' . preg_quote($case['error']['message'], '/') . '$/D');
        }

        $targets = GraphTargets::fromEnvironment($case['env']);

        self::assertEquals(($case['result'] ?? []) + ['ontologyGraph' => 'package', 'shapeGraph' => 'package'], ['ontologyGraph' => $targets->ontologyGraph, 'shapeGraph' => $targets->shapeGraph]);
    }

    /** @param array<mixed> $case */
    private static function fileOf(array $case): string
    {
        foreach (glob(Contract::directory() . '/cases/config/*.json') ?: [] as $file) {
            $layer = json_decode((string) file_get_contents($file), flags: \JSON_THROW_ON_ERROR);
            \assert($layer instanceof \stdClass && \is_array($layer->cases));
            foreach ($layer->cases as $found) {
                if ($found instanceof \stdClass && $found->id === ($case['id'] ?? null)) {
                    return json_encode($found->file, \JSON_THROW_ON_ERROR);
                }
            }
        }
        self::fail('The case is not in the contract.');
    }
}
