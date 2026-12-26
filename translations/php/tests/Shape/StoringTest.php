<?php

declare(strict_types=1);

namespace Linked\Tests\Shape;

use Linked\Exception\LinkedException;
use Linked\Exception\ResultException;
use Linked\Exception\ShapeException;
use Linked\Exception\ValidationException;
use Linked\LinkedStorage;
use Linked\Prefix;
use Linked\Query\Expr;
use Linked\Shacl\OrphanScope;
use Linked\Shacl\ShapeHash;
use Linked\Shacl\ShapeSync;
use Linked\Shacl\ShapeTurtle;
use Linked\Shapes;
use Linked\Testing\RecordingDataset;
use Linked\Tests\Fixtures\Declared;
use Linked\Tests\Fixtures\DeclaredClosed;
use Linked\Tests\Fixtures\People\Metric;
use Linked\Tests\Fixtures\People\Person;
use Linked\Tests\Fixtures\Unstorable;
use Linked\Transaction;
use PHPUnit\Framework\Attributes\After;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

/** Shapes that cannot be stored, and what a shape forbids. */
final class StoringTest extends TestCase
{
    #[After]
    protected function forget(): void
    {
        LinkedStorage::reset();
    }

    #[Test]
    public function a_path_with_an_unknown_prefix_is_not_stored(): void
    {
        $dataset = new RecordingDataset('[]');
        foreach ([
            static fn() => ShapeHash::of(Unstorable::class),
            static fn() => ShapeTurtle::of([Unstorable::class]),
            static fn() => ShapeSync::one(Unstorable::class, $dataset, force: true),
        ] as $number => $store) {
            try {
                $store();
                self::fail("Number $number was stored.");
            } catch (LinkedException $error) {
                self::assertStringContainsString('nowhere', $error->getMessage());
                $number === 2 && self::assertStringContainsString('Unstorable cannot be stored', $error->getMessage());
            }
        }
        self::assertSame([], $dataset->sent, 'The delete was sent before the create could be made.');

        // In a query it is only a name.
        self::assertStringContainsString('"fields":["name"]', Unstorable::select(fn($u) => $u->name)->toJson());
    }

    #[Test]
    public function a_prefixed_path_is_stored_as_what_it_stands_for(): void
    {
        $before = Prefix::toMap();
        try {
            Prefix::add('nowhere', 'https://somewhere.example/');
            self::assertStringContainsString('<https://somewhere.example/name>', ShapeTurtle::of([Unstorable::class]));
        } finally {
            Prefix::load($before);
        }
    }

    #[Test]
    public function the_shapes_in_the_store_have_to_be_readable_before_any_is_deleted(): void
    {
        Shapes::with([Declared::class], static function (): void {
            $found = ShapeSync::all(new RecordingDataset('null', 'null'), OrphanScope::All);
            self::assertSame([], array_filter($found, static fn($task) => $task->isDelete));

            $error = null;
            try {
                ShapeSync::all(new RecordingDataset('[]', '[{"shapeHash":"x"}]'), OrphanScope::All);
            } catch (ResultException $error) {
            }
            self::assertStringContainsString('no `id`', (string) $error?->getMessage());
        });
    }

    #[Test]
    public function what_is_disallowed_takes_no_value(): void
    {
        foreach ([
            ['integer' => 1],
            ['mixedMany' => ['a']],
            ['integer' => Expr::firstDefined(1, 2)],
        ] as $data) {
            try {
                DeclaredClosed::update($data)->for('urn:a')->toJson();
                self::fail('It was made.');
            } catch (ValidationException $error) {
                self::assertStringContainsString('takes no value on this shape', $error->getMessage());
            }
        }
        // To take away what is there is allowed.
        self::assertStringContainsString('urn:a', DeclaredClosed::update(['integer' => null])->for('urn:a')->toJson());
        self::assertStringContainsString('"integer":1', Declared::update(['integer' => 1])->for('urn:a')->toJson());
    }

    #[Test]
    public function a_store_can_be_named_for_the_iri_of_a_shape(): void
    {
        LinkedStorage::setDefaultDataset($default = new RecordingDataset());
        LinkedStorage::setDatasetForShapes($metrics = new RecordingDataset(), [Shapes::iriOf(Metric::class)]);
        Metric::count();
        self::assertCount(1, $metrics->sent);

        LinkedStorage::unsetDatasetForShape(Metric::class);
        Metric::count();
        self::assertCount(1, $default->sent);

        $this->expectException(ShapeException::class);
        LinkedStorage::setDatasetForShapes($metrics, ['NoSuchShape']);
    }

    #[Test]
    public function a_step_keeps_the_transaction(): void
    {
        $query = Person::select(fn($p) => ['name' => $p->name])->inTransaction('t1');
        foreach ([$query->limit(1), $query->toCount(), $query->toAsk(), $query->groupBy('name'), $query->where(fn($p) => $p->name->equals('Moa'))] as $step) {
            self::assertStringEndsWith(',"txId":"t1"}', $step->toJson());
        }
        LinkedStorage::setDefaultDataset($dataset = new RecordingDataset('3'));
        LinkedStorage::transaction(static fn(Transaction $transaction) => Person::count($transaction));
        self::assertStringContainsString('"txId"', $dataset->sent[0]);
    }
}
