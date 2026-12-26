<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\People\Person;

return [
    'quotes' => fn() => Person::create(['name' => 'Say "hi" \\ bye']),
    'control' => fn() => Person::create(['name' => "a\nb\tc\rd\x08e\ff\0g\x1fh\x7fi"]),
    'unicode' => fn() => Person::create(['name' => 'Zoë Größe 日本語 ñ', 'hobby' => '🎻🧗🏽']),
    'line-separators' => fn() => Person::create(['name' => "a\u{2028}b\u{2029}c"]),
    'slash-html' => fn() => Person::create(['name' => '</script> & <b>\'x\'</b>']),
    'lone-surrogate' => fn() => Person::create(['name' => "a\u{d83d}z"]),
    'empty' => fn() => Person::create(['name' => '']),
    'where' => fn() => Person::select(fn($p) => $p->name)->where(fn($p) => $p->name->equals("\"Zoë\"\n")),
    'looks-like-iri' => fn() => Person::create(['name' => 'https://example.org/x']),
    'looks-like-tag' => fn() => Person::create(['name' => '@id']),
];
