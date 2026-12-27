<?php

declare(strict_types=1);

use Linked\Extension\ExtensionDatatype;
use Linked\Extension\QueryExtension;
use Linked\Extension\QueryExtensions;
use Linked\Tests\Fixtures\FieldNotes\Field;
use Linked\Tests\Fixtures\FieldNotes\Span;

return [
    'name' => fn() => QueryExtensions::register(new QueryExtension('Span2')),
    'name-dash' => fn() => QueryExtensions::register(new QueryExtension('time-span')),
    'name-of-core' => fn() => QueryExtensions::register(new QueryExtension('min')),
    'member' => fn() => QueryExtensions::register(new QueryExtension('other', functions: ['a.b' => 'https://example.org/field/x'])),
    'member-twice' => fn() => QueryExtensions::register(new QueryExtension(
        'other',
        functions: ['x' => 'https://example.org/field/x'],
        aggregates: ['x' => 'https://example.org/field/y'],
    )),
    'relative-iri' => fn() => QueryExtensions::register(new QueryExtension('other', functions: ['x' => 'x'])),
    'datatype-taken' => fn() => QueryExtensions::register(new QueryExtension('other', datatypes: [new ExtensionDatatype(Field::span, Span::class)])),
];
