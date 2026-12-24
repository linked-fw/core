package cm.linked.shape;

import cm.linked.ontology.Rdf;

/**
 * One cell of a linked list ({@code rdf:List}). Properties of type {@code List} are read and written whole; this shape
 * is for data that spells the cells out, see {@link cm.linked.query.RdfList}.
 */
@LinkedShape(name = "List", targetClass = Rdf.List)
public interface RdfListCell extends Shape {

    /** The member in this cell. */
    @LinkedProperty(path = Rdf.first)
    Object first();

    /** The rest of the list. */
    @ObjectProperty(path = Rdf.rest, contains = true)
    RdfListCell rest();
}
