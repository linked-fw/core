<?php

declare(strict_types=1);

namespace Linked\Extension;

use Linked\TypedLiteral;

/** A value of an extension, made of the text of a literal. */
interface ParsedLiteral
{
    /** Throws when the text is not of the datatype. What a store answers is then a plain {@see TypedLiteral}. */
    public static function parse(string $text): static;
}
