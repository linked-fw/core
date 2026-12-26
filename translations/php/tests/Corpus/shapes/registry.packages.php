<?php

declare(strict_types=1);

use Linked\Shapes;
use Linked\Tests\Fixtures\FieldNotes\Section;

return [
    'names' => fn() => Shapes::packages(),
    'shapes' => fn() => Shapes::ofPackage('@example/Field_Notes'),
    'base-uri' => fn() => Shapes::ofPackage('acme.inventory'),
    'core' => fn() => Shapes::ofPackage('@_linked/core'),
    'unknown' => fn() => Shapes::ofPackage('nothing'),
    'sub-shape' => fn() => \in_array(Shapes::of(Section::class), Shapes::ofPackage('@example/Field_Notes'), true),
];
