<?php

declare(strict_types=1);

namespace Linked\Shacl;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Node;
use Linked\NodeKind;
use Linked\Shape;

/** One cell of the list that a path of several steps is. */
#[LinkedShape(
    targetClass: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#List',
    package: '@_linked/core',
    sharedTargetClass: true,
)]
final class PathList extends Shape
{
    #[Property(path: new Node('http://www.w3.org/1999/02/22-rdf-syntax-ns#first'), nodeKind: NodeKind::BlankNodeOrIri, maxCount: 1)]
    public mixed $first;

    #[Property(path: new Node('http://www.w3.org/1999/02/22-rdf-syntax-ns#rest'), nodeKind: NodeKind::BlankNodeOrIri, contains: true)]
    public ?PathList $rest;
}
