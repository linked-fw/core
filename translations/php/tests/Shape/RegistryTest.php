<?php

declare(strict_types=1);

namespace Linked\Tests\Shape;

use Linked\Exception\ShapeException;
use Linked\Graph\DraftGraph;
use Linked\Node;
use Linked\Shacl;
use Linked\Shacl\OrphanScope;
use Linked\Shacl\ShapeHash;
use Linked\Shacl\ShapeSync;
use Linked\Shacl\ShapeTurtle;
use Linked\Shacl\SyncTask;
use Linked\Shape;
use Linked\Shapes;
use Linked\Testing\RecordingDataset;
use Linked\Tests\Fixtures\FieldNotes;
use Linked\Tests\Fixtures\People;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

final class RegistryTest extends TestCase
{
    #[Test]
    public function a_directory_of_shapes_is_registered(): void
    {
        [$found, $registered] = Shapes::with([], static fn() => [
            Shapes::discover(__DIR__ . '/../Fixtures/FieldNotes', namespace: 'Linked\Tests\Fixtures\FieldNotes'),
            Shapes::ofPackage('@example/Field_Notes'),
        ]);

        // Field.php is a class but no shape; that one is passed over.
        self::assertSame(
            [
                'Article', 'Awake', 'Blank', 'Booking', 'Clash', 'Dormant', 'Entry', 'HalfSealed', 'IndexCard', 'NativeTypes', 'Notice', 'Patterns', 'PressReleaseShape',
                'Reopened', 'Resealed', 'Restated', 'Route', 'Sealed', 'Section', 'Specimen', 'SubTopic', 'Topic', 'Trail', 'Translated', 'Unsealed',
            ],
            array_map(static fn(string $class) => substr($class, \strlen('Linked\Tests\Fixtures\FieldNotes\\')), $found),
        );
        self::assertCount(\count($found), $registered);
    }

    #[Test]
    public function subdirectories_are_subnamespaces(): void
    {
        $found = Shapes::with([], static fn() => Shapes::discover(\dirname(__DIR__, 2) . '/src/', namespace: '\Linked\\'));

        self::assertContains(DraftGraph::class, $found);
        self::assertContains(Shacl\PathList::class, $found);
        self::assertNotContains(Shape::class, $found);
    }

    #[Test]
    public function a_directory_that_is_not_there_is_an_error(): void
    {
        $this->expectException(ShapeException::class);
        $this->expectExceptionMessage('There is no directory');

        Shapes::discover(__DIR__ . '/nothing', namespace: 'Nothing');
    }

    #[Test]
    public function what_a_shape_extends_is_registered_behind_what_was_asked_for(): void
    {
        $registered = Shapes::with(
            [FieldNotes\PressReleaseShape::class, FieldNotes\Topic::class],
            static fn() => array_values(array_filter(Shapes::all(), static fn($shape) => !Shapes::isBuiltIn($shape))),
        );

        self::assertSame(['PressRelease', 'Topic', 'Article', 'Entry'], array_column($registered, 'name'));
    }

    #[Test]
    public function using_a_shape_registers_it(): void
    {
        $found = Shapes::with([], static function () {
            FieldNotes\Topic::select(fn($p) => $p->name);

            return Shapes::describing('field:Topic');
        });

        self::assertSame([Shapes::of(FieldNotes\Topic::class)], $found);
    }

    #[Test]
    public function what_was_registered_before_a_scope_is_there_after_it(): void
    {
        $before = Shapes::all();
        try {
            Shapes::with([People\Dog::class], static fn() => throw new \DomainException());
        } catch (\DomainException) {
        }

        self::assertSame($before, Shapes::all());
    }

    #[Test]
    public function a_shape_with_the_iri_of_a_built_in_one_takes_its_place(): void
    {
        [$class, $count] = Shapes::with([People\PathNode::class], static fn() => [
            Shapes::byIri('https://linked.cm/shape/core/PathNode')->class,
            \count(Shapes::all()),
        ]);

        self::assertSame(People\PathNode::class, $class);
        self::assertSame(Shapes::with([], static fn() => \count(Shapes::all())), $count);
    }

    #[Test]
    public function two_shapes_with_one_iri_are_not_written_as_one(): void
    {
        $builtIn = Shapes::with([], static fn() => Shapes::byIri('https://linked.cm/shape/core/PathNode'));
        $own = Shapes::with([People\PathNode::class], static fn() => Shapes::of(People\PathNode::class));

        foreach ([ShapeTurtle::of(...), ShapeTurtle::ofSingleOwners(...)] as $write) {
            $write([$own, $own]);
            try {
                $write([$builtIn, $own]);
                self::fail('Nothing was thrown.');
            } catch (ShapeException $error) {
                self::assertStringContainsString($builtIn->class . ' and ' . $own->class . ' both have the shape IRI', $error->getMessage());
            }
        }
    }

    #[Test]
    public function a_sync_that_would_delete_all_shapes_but_the_built_in_ones_is_an_error(): void
    {
        foreach ([OrphanScope::None, OrphanScope::OwnedNamespaces] as $scope) {
            $tasks = Shapes::with([], static fn() => ShapeSync::all(new RecordingDataset('[{"id":"urn:other"}]'), $scope));
            self::assertCount(13, $tasks);
            self::assertSame([], array_filter($tasks, static fn(SyncTask $task) => $task->isDelete));
        }

        $this->expectException(ShapeException::class);
        $this->expectExceptionMessage('Shapes::discover(');

        Shapes::with([], static fn() => ShapeSync::all(new RecordingDataset('[]'), OrphanScope::All));
    }

    #[Test]
    public function a_shape_that_cannot_be_loaded_is_an_error_and_not_left_out(): void
    {
        $shape = '#[\Linked\Attribute\LinkedShape(targetClass: "urn:t", package: "@example/found")] class ';
        foreach ([
            // The autoloader looks for Second in Second.php.
            ["namespace Found\\A; $shape Second extends \\Linked\\Shape {}", 'First.php', 'Found\A\Second, but that class cannot be loaded'],
            ["namespace Found\\B; $shape Tent extends \\Found\\Nowhere {}", 'Tent.php', '"Found\Nowhere" not found'],
            ["namespace Elsewhere; $shape Tent extends \\Linked\\Shape {}", 'Tent.php', 'which is not in the namespace Found\C'],
            ['namespace Found\D; use Linked\Attribute\Property; class Tent extends \Linked\Shape { #[LiteralProperty(path: "urn:p")] public string $a; }', 'Tent.php', 'has no #[LinkedShape] attribute'],
        ] as $index => [$code, $file, $message]) {
            $namespace = 'Found\\' . 'ABCD'[$index];
            $directory = sys_get_temp_dir() . '/' . uniqid('linked-shapes-', true);
            mkdir($directory);
            file_put_contents("$directory/$file", "<?php $code");
            $load = static function (string $class) use ($directory, $namespace): void {
                $path = $directory . substr(strtr($class, '\\', '/'), \strlen($namespace)) . '.php';
                if (str_starts_with($class, $namespace) && is_file($path)) {
                    require_once $path;
                }
            };
            spl_autoload_register($load);
            try {
                Shapes::with([], static fn() => Shapes::discover($directory, namespace: $namespace));
                self::fail("Nothing was thrown for: $message");
            } catch (ShapeException|\Error $error) {
                self::assertStringContainsString($message, $error->getMessage());
            } finally {
                spl_autoload_unregister($load);
                unlink("$directory/$file");
                rmdir($directory);
            }
        }
    }

    #[Test]
    public function an_empty_text_in_a_shape_given_as_data_counts_as_a_value_only(): void
    {
        $plain = self::hashOf([], []);

        self::assertSame($plain, self::hashOf(['description' => '', 'ignoredProperties' => [], 'dependent' => false], ['name' => '', 'flags' => '', 'contains' => false]));
        self::assertNotSame($plain, self::hashOf([], ['defaultValue' => '']));
        self::assertNotSame($plain, self::hashOf([], ['hasValue' => '']));
    }

    /**
     * @param array<string, mixed> $shape
     * @param array<string, mixed> $property
     */
    private static function hashOf(array $shape, array $property): string
    {
        $property += ['id' => 'urn:s.a', 'path' => new Node('urn:p'), 'label' => 'a'];

        return ShapeHash::of(Shacl\NodeShape::node($shape + ['id' => 'urn:s', 'properties' => [$property]]));
    }
}
