<?php

declare(strict_types=1);

namespace Linked\Graph;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\ObjectProperty;
use Linked\Ontology\InferenceProbe;
use Linked\Ontology\Rdfs;
use Linked\Shape;

/**
 * The classes that a class is under, for {@see InferenceProbe}. It is not one of the built-in shapes, so no sync writes it.
 *
 * @internal
 */
#[LinkedShape(package: '@_linked/core')]
final class ClassAxioms extends Shape
{
    /** @var list<Shape> */
    #[ObjectProperty(path: Rdfs::subClassOf, shape: Shape::class)]
    public array $subClassOf;
}
