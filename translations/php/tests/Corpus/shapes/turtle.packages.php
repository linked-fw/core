<?php

declare(strict_types=1);

use Linked\Shacl\ShapeTurtle;
use Linked\Shapes;
use Linked\Tests\Fixtures;
use Linked\Tests\Fixtures\FieldNotes\Route;

return [
    'core' => fn() => ShapeTurtle::ofPackage('@_linked/core'),
    'package' => fn() => Shapes::with(
        array_values(array_diff(Fixtures::SHAPES, [Route::class])),
        static fn() => ShapeTurtle::ofPackage('@example/Field_Notes', ['field' => 'https://example.org/field/']),
    ),
    'base-uri' => fn() => ShapeTurtle::ofPackage('acme.inventory'),
    'unknown' => fn() => ShapeTurtle::ofPackage('nothing'),
    'negated-path' => fn() => ShapeTurtle::ofPackage('@example/Field_Notes'),
];
