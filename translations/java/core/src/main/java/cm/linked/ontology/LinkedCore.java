package cm.linked.ontology;

import cm.linked.Ref;

/** The terms of the Linked framework. */
public final class LinkedCore {

    /** The namespace of the terms. */
    public static final String NAMESPACE = "https://linked.cm/ont/core/";

    /** {@code core:Package}. */
    public static final String Package = NAMESPACE + "Package";

    /** {@code core:OntologyPackage}. */
    public static final String OntologyPackage = NAMESPACE + "OntologyPackage";

    /** {@code core:AssetPackage}. */
    public static final String AssetPackage = NAMESPACE + "AssetPackage";

    /** {@code core:ShapeClass}. */
    public static final String ShapeClass = NAMESPACE + "ShapeClass";

    /** {@code core:definesShape}. */
    public static final String definesShape = NAMESPACE + "definesShape";

    /** {@code core:module}. */
    public static final String module = NAMESPACE + "module";

    /** {@code core:usesShapeClass}. */
    public static final String usesShapeClass = NAMESPACE + "usesShapeClass";

    /** {@code core:editInline}. */
    public static final String editInline = NAMESPACE + "editInline";

    /** {@code core:isExtending}. */
    public static final String isExtending = NAMESPACE + "isExtending";

    /** {@code core:contains}. */
    public static final String contains = NAMESPACE + "contains";

    /** {@code core:dependent}. */
    public static final String dependent = NAMESPACE + "dependent";

    /** {@code core:PathNode}. */
    public static final String PathNode = NAMESPACE + "PathNode";

    /** {@code core:displayRank}. */
    public static final String displayRank = NAMESPACE + "displayRank";

    /** {@code core:displayHidden}. */
    public static final String displayHidden = NAMESPACE + "displayHidden";

    /** {@code core:generated}. */
    public static final String generated = NAMESPACE + "generated";

    /** {@code core:generatedShape}. */
    public static final String generatedShape = NAMESPACE + "generatedShape";

    /** {@code core:shapeHash}. */
    public static final String shapeHash = NAMESPACE + "shapeHash";

    /** {@code core:sharedTargetClass}. */
    public static final String sharedTargetClass = NAMESPACE + "sharedTargetClass";

    /** {@code core:OntologySync}. */
    public static final String OntologySync = NAMESPACE + "OntologySync";

    /** {@code core:ontologyHash}. */
    public static final String ontologyHash = NAMESPACE + "ontologyHash";

    /** {@code core:OntologyStatus}. */
    public static final String OntologyStatus = NAMESPACE + "OntologyStatus";

    /** {@code core:Draft}. */
    public static final String Draft = NAMESPACE + "Draft";

    /** {@code core:ReadyForReview}. */
    public static final String ReadyForReview = NAMESPACE + "ReadyForReview";

    /** {@code core:Published}. */
    public static final String Published = NAMESPACE + "Published";

    /** {@code core:OntologyGraph}. */
    public static final String OntologyGraph = NAMESPACE + "OntologyGraph";

    /** {@code core:ShapesGraph}. */
    public static final String ShapesGraph = NAMESPACE + "ShapesGraph";

    /** {@code core:DraftGraph}. */
    public static final String DraftGraph = NAMESPACE + "DraftGraph";

    /** {@code core:contentHash}. */
    public static final String contentHash = NAMESPACE + "contentHash";

    /** {@code core:feedsHierarchy}. */
    public static final String feedsHierarchy = NAMESPACE + "feedsHierarchy";

    /** {@code core:package}. */
    public static final String package_ = NAMESPACE + "package";

    /** {@code core:version}. */
    public static final String version = NAMESPACE + "version";

    /** {@code core:packageHash}. */
    public static final String packageHash = NAMESPACE + "packageHash";

    /** {@code core:Component}. */
    public static final String Component = NAMESPACE + "Component";

    /** {@code core:SetComponent}. */
    public static final String SetComponent = NAMESPACE + "SetComponent";

    /** {@code core:ComponentsGraph}. */
    public static final String ComponentsGraph = NAMESPACE + "ComponentsGraph";

    /** {@code core:definesComponent}. */
    public static final String definesComponent = NAMESPACE + "definesComponent";

    /** {@code core:exportName}. */
    public static final String exportName = NAMESPACE + "exportName";

    /** {@code core:startShape}. */
    public static final String startShape = NAMESPACE + "startShape";

    /** {@code core:queryShape}. */
    public static final String queryShape = NAMESPACE + "queryShape";

    /** {@code core:query}. */
    public static final String query = NAMESPACE + "query";

    /** {@code core:commit}. */
    public static final String commit = NAMESPACE + "commit";

    private LinkedCore() {}

    /** A term of the namespace by its local name. */
    public static Ref ns(String term) {
        return Ref.of(NAMESPACE + term);
    }
}
