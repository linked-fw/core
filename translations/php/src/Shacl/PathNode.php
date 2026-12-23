<?php

declare(strict_types=1);

namespace Linked\Shacl;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Node;
use Linked\NodeKind;
use Linked\Shape;

/** A property path with an operator: one of its properties is set. */
#[LinkedShape(
    targetClass: 'https://linked.cm/ont/core/PathNode',
    package: '@_linked/core',
)]
final class PathNode extends Shape
{
    #[Property(path: new Node('http://www.w3.org/ns/shacl#inversePath'), nodeKind: NodeKind::BlankNodeOrIri, maxCount: 1)]
    public mixed $inversePath;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#alternativePath'), nodeKind: NodeKind::BlankNodeOrIri, contains: true)]
    public ?PathList $alternativePath;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#zeroOrMorePath'), nodeKind: NodeKind::BlankNodeOrIri, maxCount: 1)]
    public mixed $zeroOrMorePath;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#oneOrMorePath'), nodeKind: NodeKind::BlankNodeOrIri, maxCount: 1)]
    public mixed $oneOrMorePath;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#zeroOrOnePath'), nodeKind: NodeKind::BlankNodeOrIri, maxCount: 1)]
    public mixed $zeroOrOnePath;
}
