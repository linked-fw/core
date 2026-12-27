<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Extension\ParsedLiteral;
use Linked\TypedLiteral;

/** Whole numbers from one to another, `1..5`: the value type of `span`, the extension of the wire contract. */
final class Span extends TypedLiteral implements ParsedLiteral
{
    public function __construct(string $text)
    {
        parent::__construct($text, Field::span);
        if (preg_match('/^-?\d+\.\.-?\d+$/D', $text) !== 1) {
            throw new \InvalidArgumentException(\sprintf('"%s" is no span.', $text));
        }
    }

    public static function parse(string $text): static
    {
        return new self($text);
    }
}
