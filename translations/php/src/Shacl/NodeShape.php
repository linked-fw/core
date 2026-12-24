<?php

declare(strict_types=1);

namespace Linked\Shacl;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Datatype;
use Linked\ListOf;
use Linked\Node;
use Linked\NodeKind;
use Linked\Shape;
use Linked\Shapes;

/** A shape as a node in a store. {@see Shapes} has the shapes of the program itself. */
#[LinkedShape(
    targetClass: 'http://www.w3.org/ns/shacl#NodeShape',
    package: '@_linked/core',
    description: 'Represents a SHACL NodeShape; defines constraints for a class of RDF nodes. Links to multiple PropertyShapes. (schema, constraint, class validation)',
)]
final class NodeShape extends Shape
{
    /** @var list<PropertyShape> */
    #[Property(path: new Node('http://www.w3.org/ns/shacl#property'), shape: PropertyShape::class, contains: true)]
    public array $properties;

    #[Property(path: new Node('http://www.w3.org/2000/01/rdf-schema#comment'), datatype: Datatype::Any)]
    public ?string $description;

    #[Property(path: new Node('http://www.w3.org/1999/02/22-rdf-syntax-ns#type'), shape: Shape::class, maxCount: 1)]
    public ?Shape $type;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#targetClass'), shape: Shape::class)]
    public ?Shape $targetClass;

    /** @var list<Shape> */
    #[Property(path: new Node('http://www.w3.org/ns/shacl#targetNode'), shape: Shape::class)]
    public array $targetNode;

    /** @var list<NodeShape> */
    #[Property(path: new Node('https://linked.cm/ont/core/isExtending'), shape: NodeShape::class)]
    public array $extends;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#closed'))]
    public ?bool $closed;

    /** @var list<Node> */
    #[Property(path: new Node('http://www.w3.org/ns/shacl#ignoredProperties'), list: ListOf::Nodes)]
    public array $ignoredProperties;

    #[Property(path: new Node('https://linked.cm/ont/core/dependent'))]
    public ?bool $dependent;

    #[Property(path: new Node('https://linked.cm/ont/core/sharedTargetClass'))]
    public ?bool $sharedTargetClass;

    /** @var list<Shape> */
    #[Property(path: new Node('http://www.w3.org/ns/shacl#targetObjectsOf'), shape: Shape::class)]
    public array $targetObjectsOf;

    #[Property(path: new Node('https://linked.cm/ont/core/generated'))]
    public ?bool $generated;

    /** @var list<NodeShape> */
    #[Property(path: new Node('https://linked.cm/ont/core/generatedShape'), shape: NodeShape::class, contains: true)]
    public array $generatedShapes;

    #[Property(path: new Node('https://linked.cm/ont/core/shapeHash'), datatype: Datatype::String)]
    public ?string $shapeHash;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#class'), shape: Shape::class)]
    public ?Shape $class;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#or'), nodeKind: NodeKind::BlankNodeOrIri, maxCount: 1)]
    public mixed $orShapes;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#name'), datatype: Datatype::Any)]
    public ?string $name;

    /** @var list<Shape> */
    #[Property(path: new Node('http://www.w3.org/ns/shacl#targetSubjectsOf'), shape: Shape::class)]
    public array $targetSubjectsOf;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#deactivated'))]
    public ?bool $deactivated;

    /** @var list<string> */
    #[Property(path: new Node('http://www.w3.org/ns/shacl#message'), datatype: Datatype::Any)]
    public array $message;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#severity'), shape: Shape::class)]
    public ?Shape $severity;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#and'), nodeKind: NodeKind::BlankNodeOrIri, maxCount: 1)]
    public mixed $andShapes;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#xone'), nodeKind: NodeKind::BlankNodeOrIri, maxCount: 1)]
    public mixed $xoneShapes;

    #[Property(path: new Node('http://www.w3.org/ns/shacl#not'))]
    public ?NodeShape $notShape;
}
