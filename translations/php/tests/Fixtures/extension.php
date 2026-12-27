<?php

declare(strict_types=1);

use Linked\Extension\ExtensionDatatype;
use Linked\Extension\ExtensionFunction;
use Linked\Extension\QueryExtension;
use Linked\Extension\QueryExtensions;
use Linked\Tests\Fixtures\FieldNotes\Field;
use Linked\Tests\Fixtures\FieldNotes\Span;
use Linked\Tests\Fixtures\FieldNotes\SpanExpression;
use Linked\Tests\Fixtures\FieldNotes\SpanSet;

// The extension of the wire contract, `extension.json`.
QueryExtensions::register(new QueryExtension(
    'span',
    functions: [
        'overlaps' => Field::overlaps,
        'measure' => new ExtensionFunction(Field::measure, trailing: [Field::whole]),
        'widen' => Field::widen,
        'same' => Field::same,
    ],
    aggregates: ['hull' => Field::hull],
    datatypes: [new ExtensionDatatype(Field::span, Span::class, SpanExpression::class, SpanSet::class)],
));
