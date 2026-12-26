<?php

declare(strict_types=1);

namespace Linked\Tests\Query;

use Linked\Extension\ParsedLiteral;
use Linked\TypedLiteral;

/** The value type of an extension that {@see ExtensionTest} registers. */
final class Tally extends TypedLiteral implements ParsedLiteral
{
    public static function parse(string $text): static
    {
        return new self($text, 'urn:tally');
    }
}
