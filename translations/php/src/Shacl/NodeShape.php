<?php

declare(strict_types=1);

namespace Linked\Shacl;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Attribute\ObjectProperty;
use Linked\Node;
use Linked\Ontology\LinkedCore;
use Linked\Ontology\Rdf;
use Linked\Ontology\Rdfs;
use Linked\Ontology\Shacl;
use Linked\Ontology\Xsd;
use Linked\Shape;
use Linked\Shapes;

/** A shape as a node in a store. {@see Shapes} has the shapes of the program itself. */
#[LinkedShape(
    targetClass: Shacl::NodeShape,
    package: '@_linked/core',
    description: 'Represents a SHACL NodeShape; defines constraints for a class of RDF nodes. Links to multiple PropertyShapes. (schema, constraint, class validation)',
)]
final class NodeShape extends Shape
{
    /** @var list<PropertyShape> */
    #[ObjectProperty(path: Shacl::property, shape: PropertyShape::class, contains: true)]
    public array $properties;

    #[LiteralProperty(path: Rdfs::comment)]
    public ?string $description;

    #[ObjectProperty(path: Rdf::type, shape: Shape::class, maxCount: 1)]
    public ?Shape $type;

    #[ObjectProperty(path: Shacl::targetClass, shape: Shape::class)]
    public ?Shape $targetClass;

    /** @var list<Shape> */
    #[ObjectProperty(path: Shacl::targetNode, shape: Shape::class)]
    public array $targetNode;

    /** @var list<NodeShape> */
    #[ObjectProperty(path: LinkedCore::isExtending, shape: NodeShape::class)]
    public array $extends;

    #[LiteralProperty(path: Shacl::closed)]
    public ?bool $closed;

    /** @var list<Node> */
    #[ObjectProperty(path: Shacl::ignoredProperties, list: true)]
    public array $ignoredProperties;

    #[LiteralProperty(path: LinkedCore::dependent)]
    public ?bool $dependent;

    #[LiteralProperty(path: LinkedCore::sharedTargetClass)]
    public ?bool $sharedTargetClass;

    /** @var list<Shape> */
    #[ObjectProperty(path: Shacl::targetObjectsOf, shape: Shape::class)]
    public array $targetObjectsOf;

    #[LiteralProperty(path: LinkedCore::generated)]
    public ?bool $generated;

    /** @var list<NodeShape> */
    #[ObjectProperty(path: LinkedCore::generatedShape, shape: NodeShape::class, contains: true)]
    public array $generatedShapes;

    #[LiteralProperty(path: LinkedCore::shapeHash, datatype: Xsd::string)]
    public ?string $shapeHash;

    #[ObjectProperty(path: Shacl::class_, shape: Shape::class)]
    public ?Shape $class;

    #[ObjectProperty(path: Shacl::or, nodeKind: Shacl::BlankNodeOrIRI, maxCount: 1)]
    public mixed $orShapes;

    #[LiteralProperty(path: Shacl::name)]
    public ?string $name;

    /** @var list<Shape> */
    #[ObjectProperty(path: Shacl::targetSubjectsOf, shape: Shape::class)]
    public array $targetSubjectsOf;

    #[LiteralProperty(path: Shacl::deactivated)]
    public ?bool $deactivated;

    /** @var list<string> */
    #[LiteralProperty(path: Shacl::message)]
    public array $message;

    #[ObjectProperty(path: Shacl::severity, shape: Shape::class)]
    public ?Shape $severity;

    #[ObjectProperty(path: Shacl::and, nodeKind: Shacl::BlankNodeOrIRI, maxCount: 1)]
    public mixed $andShapes;

    #[ObjectProperty(path: Shacl::xone, nodeKind: Shacl::BlankNodeOrIRI, maxCount: 1)]
    public mixed $xoneShapes;

    #[ObjectProperty(path: Shacl::not)]
    public ?NodeShape $notShape;
}
