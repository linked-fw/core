package cm.linked.graph;

import cm.linked.ontology.LinkedCore;
import cm.linked.ontology.Xsd;
import cm.linked.shape.LinkedShape;
import cm.linked.shape.LiteralProperty;
import cm.linked.shape.Shape;

/** What the last sync of ontologies into the default graph wrote. */
@LinkedShape(
        targetClass = LinkedCore.OntologySync,
        description =
                "The combined hash of the ontology the 'default' graph mode of ontology sync last wrote into the default graph. (ontology sync)")
public interface OntologySync extends Shape {

    /** The hash. */
    @LiteralProperty(path = LinkedCore.ontologyHash, datatype = Xsd.string)
    String ontologyHash();
}
