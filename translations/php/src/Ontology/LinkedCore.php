<?php

declare(strict_types=1);

namespace Linked\Ontology;

use Linked\Attribute\Ontology;

/** The terms of Linked itself. */
#[Ontology(name: 'core', suggestedPrefix: 'core', data: ['../../data/core.ttl'])]
enum LinkedCore: string implements Term
{
    use Terms;

    public const NS = 'https://linked.cm/ont/core/';

    case Package = self::NS . 'Package';
    case OntologyPackage = self::NS . 'OntologyPackage';
    case AssetPackage = self::NS . 'AssetPackage';
    case ShapeClass = self::NS . 'ShapeClass';
    case definesShape = self::NS . 'definesShape';
    case module = self::NS . 'module';
    case usesShapeClass = self::NS . 'usesShapeClass';
    case editInline = self::NS . 'editInline';
    case isExtending = self::NS . 'isExtending';
    case contains = self::NS . 'contains';
    case dependent = self::NS . 'dependent';
    case PathNode = self::NS . 'PathNode';
    case displayRank = self::NS . 'displayRank';
    case displayHidden = self::NS . 'displayHidden';
    case generated = self::NS . 'generated';
    case generatedShape = self::NS . 'generatedShape';
    case shapeHash = self::NS . 'shapeHash';
    case sharedTargetClass = self::NS . 'sharedTargetClass';
    case OntologySync = self::NS . 'OntologySync';
    case ontologyHash = self::NS . 'ontologyHash';
    case OntologyStatus = self::NS . 'OntologyStatus';
    case Draft = self::NS . 'Draft';
    case ReadyForReview = self::NS . 'ReadyForReview';
    case Published = self::NS . 'Published';
    case OntologyGraph = self::NS . 'OntologyGraph';
    case ShapesGraph = self::NS . 'ShapesGraph';
    case DraftGraph = self::NS . 'DraftGraph';
    case contentHash = self::NS . 'contentHash';
    case feedsHierarchy = self::NS . 'feedsHierarchy';
    case package = self::NS . 'package';
    case version = self::NS . 'version';
    case packageHash = self::NS . 'packageHash';
    case Component = self::NS . 'Component';
    case SetComponent = self::NS . 'SetComponent';
    case ComponentsGraph = self::NS . 'ComponentsGraph';
    case definesComponent = self::NS . 'definesComponent';
    case exportName = self::NS . 'exportName';
    case startShape = self::NS . 'startShape';
    case queryShape = self::NS . 'queryShape';
    case query = self::NS . 'query';
    case commit = self::NS . 'commit';
}
