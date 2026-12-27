<?php

declare(strict_types=1);

namespace Linked\Shacl;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\ObjectProperty;
use Linked\Ontology\LinkedCore;
use Linked\Ontology\Shacl;
use Linked\Shape;

/** A property path with an operator: one of its properties is set. */
#[LinkedShape(
    targetClass: LinkedCore::PathNode,
    package: '@_linked/core',
)]
final class PathNode extends Shape
{
    #[ObjectProperty(path: Shacl::inversePath, nodeKind: Shacl::BlankNodeOrIRI, maxCount: 1)]
    public mixed $inversePath;

    #[ObjectProperty(path: Shacl::alternativePath, nodeKind: Shacl::BlankNodeOrIRI, contains: true)]
    public ?PathList $alternativePath;

    #[ObjectProperty(path: Shacl::zeroOrMorePath, nodeKind: Shacl::BlankNodeOrIRI, maxCount: 1)]
    public mixed $zeroOrMorePath;

    #[ObjectProperty(path: Shacl::oneOrMorePath, nodeKind: Shacl::BlankNodeOrIRI, maxCount: 1)]
    public mixed $oneOrMorePath;

    #[ObjectProperty(path: Shacl::zeroOrOnePath, nodeKind: Shacl::BlankNodeOrIRI, maxCount: 1)]
    public mixed $zeroOrOnePath;
}
