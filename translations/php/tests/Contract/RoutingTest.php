<?php

declare(strict_types=1);

namespace Linked\Tests\Contract;

use Linked\Dataset;
use Linked\Exception\GraphQueryException;
use Linked\Exception\QueryException;
use Linked\Exception\TransactionEndedException;
use Linked\Exception\UnresolvedContextException;
use Linked\Exception\ValidationException;
use Linked\Graph\DraftGraph;
use Linked\Graph\NamedGraph;
use Linked\Graph\OntologyGraph;
use Linked\LinkedStorage;
use Linked\Shape;
use Linked\Shapes;
use Linked\Tests\Contract;
use Linked\Tests\Corpus\Queries;
use Linked\Tests\Fixtures;
use Linked\Transaction;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/**
 * Which dataset gets a query, what is refused before it is sent, and transactions over several datasets.
 *
 * @phpstan-type Store array{supports: list<string>, without?: list<string>}
 * @phpstan-type Step array{
 *     do: string, store?: string|null, shapes?: list<string>, shape?: string, query?: string, to?: string, in?: string,
 *     tx?: string, steps?: list<mixed>, throws?: string, sent: list<array<string, mixed>>, value?: mixed,
 *     error?: array{name: string, message: string, code?: string, cause?: string, outcomeUnknown?: bool}, warnings?: list<string>, state?: string,
 * }
 */
final class RoutingTest extends TestCase
{
    /** @var array<string, RoutedStore> */
    private array $stores = [];

    /** @var array<string, Transaction> */
    private array $transactions = [];

    /** @var list<string> */
    private array $warnings = [];

    /** Whether the function of a transaction runs. */
    private bool $isInside = false;

    private Exchanges $exchanges;

    protected function setUp(): void
    {
        LinkedStorage::reset();
        $this->exchanges = new Exchanges();
        set_error_handler(function (int $level, string $message): bool {
            $this->warnings[] = $message;

            return true;
        }, \E_USER_WARNING);
    }

    protected function tearDown(): void
    {
        restore_error_handler();
        LinkedStorage::reset();
    }

    /** @param array{id: string, stores: array<string, Store>, steps: list<Step>} $case */
    #[Test]
    #[DataProvider('cases')]
    public function it_goes_as_in_core(array $case): void
    {
        foreach ($case['stores'] as $name => $store) {
            $this->stores[$name] = RoutedStore::named($name, $store['supports'], $store['without'] ?? [], $this->exchanges);
        }
        Shapes::with(Fixtures::DSL, function () use ($case): void {
            foreach ($case['steps'] as $step) {
                $this->step($step);
            }
        });
    }

    /** @return iterable<string, array{array<mixed>}> */
    public static function cases(): iterable
    {
        return Contract::provide('routing');
    }

    /** @param Step $step */
    private function step(array $step): void
    {
        $before = [$this->exchanges->expected, $this->warnings];
        $this->warnings = [];
        $this->exchanges->expected = $step['sent'];
        $what = json_encode(array_diff_key($step, ['steps' => 0, 'sent' => 0]), \JSON_THROW_ON_ERROR);
        $error = $value = null;
        try {
            $value = $this->perform($step);
        } catch (\PHPUnit\Framework\Exception $failure) {
            throw $failure;
        } catch (\Exception $error) {
        }

        if (isset($step['error'])) {
            self::assertNotNull($error, 'Nothing was thrown: ' . $what);
            self::assertSame($step['error']['outcomeUnknown'] ?? false, $error instanceof QueryException && $error->outcomeUnknown, $what);
            self::assertSame($step['error']['name'] === 'TransactionEndedError', $error instanceof TransactionEndedException, $what . $error);
            self::assertSame($step['error']['name'] === 'GraphQueryError', $error instanceof GraphQueryException, $what);
            self::assertSame($step['error']['code'] ?? null, $error instanceof GraphQueryException ? $error->errorCode : null, $what);
            self::assertSame($step['error']['name'] === 'UnresolvedContextError', $error instanceof UnresolvedContextException, $what);
            // What this library finds wrong it says in its own words.
            if (isset($step['error']['cause']) && !$error->getPrevious() instanceof ValidationException) {
                self::assertSame($step['error']['cause'], $error->getPrevious()?->getMessage(), $what);
            }
        } else {
            self::assertNull($error, $what . "\n" . $error);
            // A list of rows is never null, also of a context without a value.
            $expected = isset($step['sent'][0]['unset']) ? [] : $step['value'] ?? null;
            if (!\array_key_exists('value', $step) && $step['do'] === 'send' && preg_match('~^delete/|/delete$~', $step['query'] ?? '') === 1) {
                // Core gives nothing for a delete that names no nodes; here it is what the dataset said.
                self::assertSame(['deleted' => [], 'count' => 0], $value, $what);
            } else {
                self::assertSame($expected, $value, $what);
            }
        }
        self::assertSame([], $this->exchanges->expected, 'Was not sent: ' . $what);
        if ($step['do'] === 'send' && !isset($step['in']) && $this->isInside) {
            // This library sees a query that runs beside the transaction around it.
            self::assertStringContainsString('ran outside the transaction', array_shift($this->warnings) ?? '');
        }
        self::assertCount(\count($step['warnings'] ?? []), $this->warnings, $what . implode("\n", $this->warnings));
        if (isset($step['state'])) {
            self::assertSame($step['state'], $this->transactions[$step['tx'] ?? $step['in'] ?? '']->state()->value, $what);
        }
        [$this->exchanges->expected, $this->warnings] = $before;
    }

    /** @param Step $step */
    private function perform(array $step): mixed
    {
        $store = $step['store'] ?? $step['to'] ?? null;
        $store = $store === null ? null : $this->stores[$store];
        $shape = isset($step['shape']) ? self::shape($step['shape']) : null;
        $transaction = $this->transactions[$step['tx'] ?? $step['in'] ?? ''] ?? null;

        return match ($step['do']) {
            'default' => self::nothing(static fn() => LinkedStorage::setDefaultDataset($store)),
            'pin' => self::nothing(static fn() => LinkedStorage::setDatasetForShapes($store ?? self::fail(), array_map(self::shape(...), $step['shapes'] ?? []))),
            'unpin' => self::nothing(static fn() => LinkedStorage::unsetDatasetForShape($shape ?? self::fail())),
            'stores' => array_map($this->nameOf(...), LinkedStorage::getDatasets()),
            'storeOf' => $this->nameOf(LinkedStorage::getDatasetForShapeClass($shape ?? self::fail())),
            'send' => self::plain(Queries::run($step['query'] ?? '', $transaction ?? $store)),
            'begin' => self::nothing(fn() => $this->transactions[$step['tx'] ?? ''] = LinkedStorage::begin()),
            'nest' => $transaction?->begin(),
            'commit' => self::nothing(static fn() => $transaction?->commit()),
            'rollback' => self::nothing(static fn() => $transaction?->rollback()),
            'transaction' => LinkedStorage::transaction(function (Transaction $transaction) use ($step): string {
                $this->transactions[$step['tx'] ?? ''] = $transaction;
                $this->isInside = true;
                foreach ($step['steps'] ?? [] as $inner) {
                    /** @var Step $inner */
                    $this->step($inner);
                }
                $this->isInside = false;

                return isset($step['throws']) ? throw new \RuntimeException($step['throws']) : 'done';
            }),
            default => self::fail('A step this test does not know: ' . $step['do']),
        };
    }

    /** @return class-string<Shape> */
    private static function shape(string $name): string
    {
        return match ($name) {
            'NamedGraph' => NamedGraph::class,
            'OntologyGraph' => OntologyGraph::class,
            'DraftGraph' => DraftGraph::class,
            default => Fixtures::named($name),
        };
    }

    private function nameOf(?Dataset $dataset): ?string
    {
        return $dataset instanceof RoutedStore ? $dataset->name : null;
    }

    private static function nothing(\Closure $do): null
    {
        $do();

        return null;
    }

    /** A typed answer as the JSON it was read from. */
    private static function plain(mixed $value): mixed
    {
        return json_decode(json_encode($value, \JSON_THROW_ON_ERROR), true);
    }
}
