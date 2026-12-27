<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\FieldNotes\Notice;

return [
    'blank-no-break' => fn() => Notice::create(['blank' => "\u{a0}"]),
    'blank-byte-order-mark' => fn() => Notice::create(['blank' => "\u{feff}"]),
    'blank-line-separator' => fn() => Notice::create(['blank' => "\u{2028}"]),
    'unit-next-line' => fn() => Notice::create(['unit' => "\u{85}"]),
    'point' => fn() => Notice::create(['point' => '🎻']),
    'dashed' => fn() => Notice::create(['dashed' => '1-x']),
    'letter' => fn() => Notice::create(['letter' => 'S']),
    'line' => fn() => Notice::create(['line' => "no\u{2028}ok"]),
    'folded-long-s' => fn() => Notice::create(['folded' => "\u{17f}"]),
    'folded-kelvin' => fn() => Notice::create(['folded' => "\u{212a}"]),
    'edge-other' => fn() => Notice::create(['edge' => "\u{e9}x"]),
];
