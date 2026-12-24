/** Shapes as Java interfaces, and queries on them that are written as DSL-JSON. */
module cm.linked.core {
    exports cm.linked;
    exports cm.linked.graph;
    exports cm.linked.ontology;
    exports cm.linked.query;
    exports cm.linked.shacl;
    exports cm.linked.shape;

    uses cm.linked.ontology.OntologyProvider;
    uses cm.linked.shape.ShapeProvider;
}
