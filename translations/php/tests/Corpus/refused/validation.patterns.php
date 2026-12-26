<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\FieldNotes\Notice;

return [
    'blank-next-line' => fn() => Notice::create(['blank' => "\u{85}"]),
    'blank-separator' => fn() => Notice::create(['blank' => "\u{1c}"]),
    'digits' => fn() => Notice::create(['digits' => "\u{663}"]),
    'digits-line-end' => fn() => Notice::create(['digits' => "12\n"]),
    'word' => fn() => Notice::create(['word' => "\u{e9}"]),
    'unit' => fn() => Notice::create(['unit' => '🎻']),
    'unit-line-separator' => fn() => Notice::create(['unit' => "\u{2028}"]),
    'unit-return' => fn() => Notice::create(['unit' => "\r"]),
    'dashed-other' => fn() => Notice::create(['dashed' => 'a']),
    'letter-kelvin' => fn() => Notice::create(['letter' => "\u{212a}"]),
    'letter-long-s' => fn() => Notice::create(['letter' => "\u{17f}"]),
    'line-other' => fn() => Notice::create(['line' => 'nok']),
    'folded-other' => fn() => Notice::create(['folded' => "\u{e9}"]),
    'edge-long-s' => fn() => Notice::create(['edge' => "\u{17f}x"]),
];
