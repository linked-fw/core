<?php

declare(strict_types=1);

use Linked\Node;
use Linked\Package;
use Linked\Shapes;

return [
    'all' => fn() => Shapes::all(),
    'all-classes' => fn() => array_map(static fn($shape) => Shapes::of($shape->class ?? throw new LogicException()), Shapes::all()),
    'by-iri' => fn() => Shapes::byIri(Package::named('@example/Field_Notes')->shapeIri('Topic')),
    'class-by-iri' => fn() => Shapes::of(Shapes::byIri('https://linked.cm/shape/field-notes/PressRelease')->class ?? throw new LogicException()),
    'by-reference' => fn() => Shapes::byIri((new Node('https://acme.example.org/shape/acme-inventory/Part'))->id),
    'unknown' => fn() => Shapes::tryByIri('https://linked.cm/shape/field-notes/Nothing'),
];
