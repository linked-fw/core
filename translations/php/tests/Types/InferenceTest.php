<?php

declare(strict_types=1);

namespace Linked\Tests\Types;

use PHPStan\Testing\TypeInferenceTestCase;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;

/** PHPStan knows what everything in a query is: `data/` says what it must find. */
final class InferenceTest extends TypeInferenceTestCase
{
    #[Test]
    #[DataProvider('assertions')]
    public function phpstan_knows_the_type(string $assertType, string $file, mixed ...$arguments): void
    {
        $this->assertFileAsserts($assertType, $file, ...$arguments);
    }

    /** @return iterable<mixed> */
    public static function assertions(): iterable
    {
        yield from self::gatherAssertTypes(__DIR__ . '/data/queries.php');
        yield from self::gatherAssertTypes(__DIR__ . '/data/mistakes.php');
        yield from self::gatherAssertTypes(__DIR__ . '/data/results.php');
    }

    public static function getAdditionalConfigFiles(): array
    {
        return [__DIR__ . '/../../extension.neon'];
    }
}
