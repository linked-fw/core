<?php

declare(strict_types=1);

namespace Linked\Tests;

use Linked\Shacl\ShapeTurtle;
use Linked\Shape;
use Linked\Shapes;
use PHPUnit\Framework\Attributes\RunInSeparateProcess;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

final class ReadmeTest extends TestCase
{
    /** In a process of its own, for the prefixes and the package that it registers. */
    #[Test]
    #[RunInSeparateProcess]
    public function the_first_shapes_can_be_synced_as_they_are(): void
    {
        $readme = (string) file_get_contents(\dirname(__DIR__) . '/README.md');
        self::assertSame(1, preg_match('/```php\n(namespace Acme\\\\Shapes;.*?)```/s', $readme, $matches));

        eval($matches[1]);
        foreach (['Person', 'Company', 'Employee'] as $name) {
            $class = 'Acme\Shapes\\' . $name;
            self::assertTrue(is_subclass_of($class, Shape::class));
            Shapes::register($class);
        }
        $turtle = (string) ShapeTurtle::ofPackage('acme', ['o' => 'https://example.org/']);

        self::assertStringContainsString('sh:path o:knows .', $turtle);
        self::assertStringContainsString('sh:path [ sh:inversePath o:employer ] .', $turtle);
        self::assertStringNotContainsString('<ex:', $turtle, 'A prefixed name in a path would be stored as it is.');
    }
}
