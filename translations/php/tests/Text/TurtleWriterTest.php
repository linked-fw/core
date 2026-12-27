<?php

declare(strict_types=1);

namespace Linked\Tests\Text;

use Linked\Exception\LinkedException;
use Linked\Shacl\NodeShape;
use Linked\Shacl\ShapeTurtle;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Test;
use PHPUnit\Framework\TestCase;

final class TurtleWriterTest extends TestCase
{
    /** @param array<string, mixed> $data */
    #[Test]
    #[DataProvider('brokenTexts')]
    public function bytes_that_are_no_utf8_are_refused(array $data): void
    {
        $this->expectException(LinkedException::class);
        $this->expectExceptionMessage('is not valid UTF-8');
        ShapeTurtle::of([NodeShape::node($data)]);
    }

    /** @return iterable<string, array{array<string, mixed>}> */
    public static function brokenTexts(): iterable
    {
        yield 'a text' => [['id' => 'urn:shape', 'description' => "caf\xE9"]];
        yield 'an IRI' => [['id' => "urn:caf\xE9", 'description' => 'café']];
    }
}
