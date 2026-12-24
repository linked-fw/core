<?php

declare(strict_types=1);

namespace Linked\Shacl;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\ObjectProperty;
use Linked\Ontology\Rdf;
use Linked\Ontology\Shacl;
use Linked\Shape;

/** One cell of the list that a path of several steps is. */
#[LinkedShape(
    targetClass: Rdf::List,
    package: '@_linked/core',
    sharedTargetClass: true,
)]
final class PathList extends Shape
{
    #[ObjectProperty(path: Rdf::first, nodeKind: Shacl::BlankNodeOrIRI, maxCount: 1)]
    public mixed $first;

    #[ObjectProperty(path: Rdf::rest, nodeKind: Shacl::BlankNodeOrIRI, contains: true)]
    public ?PathList $rest;
}
