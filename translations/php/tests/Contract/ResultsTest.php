<?php

declare(strict_types=1);

namespace Linked\Tests\Contract;

use Linked\Exception\ResultException;
use Linked\Node;
use Linked\Result\DeleteResult;
use Linked\Result\GraphResult;
use Linked\Result\Row;
use Linked\Shapes;
use Linked\Testing\RecordingDataset;
use Linked\Tests\Contract;
use Linked\Tests\Corpus\Queries;
use Linked\Tests\Fixtures;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/**
 * What `exec()` gives for what a server answers.
 *
 * @phpstan-type ResultCase array{id: string, query: string, answer: string, value?: mixed, misfit?: string}
 */
final class ResultsTest extends TestCase
{
    /** @param ResultCase $case */
    #[Test]
    #[DataProvider('cases')]
    public function the_answer_has_types(array $case): void
    {
        if (!Contract::has('results')) {
            self::markTestSkipped('The contract of contract.lock.json has no such cases yet.');
        }
        $run = static fn() => Shapes::with(
            Fixtures::DSL,
            static fn() => Queries::run($case['query'], new RecordingDataset($case['answer'])),
        );
        if (isset($case['misfit'])) {
            try {
                $run();
            } catch (ResultException $error) {
                self::assertMatchesRegularExpression('/(?:^|\.)' . preg_quote($case['misfit'], '/') . '$/', $error->field, $error->getMessage());
                self::assertStringContainsString($case['misfit'], $error->getMessage());

                return;
            }
            self::fail('The answer was read.');
        }
        // Core gives a node without an IRI for an update of all nodes; here there is none.
        $isOfAll = $case['answer'] === '{"id":""}';
        self::assertSame($isOfAll ? null : self::expected($case['value'] ?? null), self::plain($run()));
    }

    /** @return iterable<string, array{array<mixed>}> */
    public static function cases(): iterable
    {
        return Contract::provide('results');
    }

    private static function expected(mixed $value): mixed
    {
        if (!\is_array($value)) {
            return $value;
        }
        if (isset($value['@value']) && \is_string($value['@value'])) {
            return match ($value['@type'] ?? null) {
                'xsd:integer', 'xsd:long' => (int) $value['@value'],
                'xsd:decimal', 'xsd:double', 'xsd:float' => (float) $value['@value'],
                default => (new \DateTimeImmutable($value['@value'], new \DateTimeZone('UTC')))->format(\DATE_RFC3339_EXTENDED),
            };
        }

        return self::sorted(array_map(self::expected(...), $value));
    }

    private static function plain(mixed $value): mixed
    {
        return match (true) {
            $value instanceof Row => self::plain($value->toArray()),
            $value instanceof DeleteResult, $value instanceof GraphResult => self::plain($value->jsonSerialize()),
            $value instanceof Node => ['id' => $value->id],
            $value instanceof \DateTimeImmutable => $value->format(\DATE_RFC3339_EXTENDED),
            $value instanceof \BackedEnum => $value->value,
            \is_array($value) => self::sorted(array_map(self::plain(...), $value)),
            default => $value,
        };
    }

    /**
     * @param array<mixed> $value
     *
     * @return array<mixed>
     */
    private static function sorted(array $value): array
    {
        if (!array_is_list($value)) {
            ksort($value);
        }

        return $value;
    }
}
