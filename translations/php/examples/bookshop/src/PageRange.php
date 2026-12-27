<?php

declare(strict_types=1);

namespace Bookshop;

use Linked\Extension\ParsedLiteral;
use Linked\TypedLiteral;

/** Pages from one to another, `12-40`. */
final class PageRange extends TypedLiteral implements ParsedLiteral
{
    public function __construct(public readonly int $from, public readonly int $to)
    {
        parent::__construct("$from-$to", Shop::PageRange);
    }

    public static function parse(string $text): static
    {
        return preg_match('/^(\d+)-(\d+)$/D', $text, $pages) === 1
            ? new self((int) $pages[1], (int) $pages[2])
            : throw new \InvalidArgumentException('Pages are written as "12-40".');
    }
}
