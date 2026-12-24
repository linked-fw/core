package cm.linked.graph;

import cm.linked.XSD;
import cm.linked.shape.LinkedShape;
import cm.linked.shape.Property;
import cm.linked.shape.Shape;

/** What the last sync of ontologies into the default graph wrote. */
@LinkedShape(
        targetClass = "https://linked.cm/ont/core/OntologySync",
        description =
                "The combined hash of the ontology the 'default' graph mode of ontology sync last wrote into the default graph. (ontology sync)")
public interface OntologySync extends Shape {

    /** The hash. */
    @Property(path = "https://linked.cm/ont/core/ontologyHash", datatype = XSD.STRING)
    String ontologyHash();
}
