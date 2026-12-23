package cm.linked.shape;

/**
 * One cell of a linked list ({@code rdf:List}). Properties of type {@code List} are read and written whole; this shape
 * is for data that spells the cells out, see {@link cm.linked.query.RdfList}.
 */
@LinkedShape(name = "List", targetClass = "http://www.w3.org/1999/02/22-rdf-syntax-ns#List")
public interface RdfListCell extends Shape {

    /** The member in this cell. */
    @Property(path = "http://www.w3.org/1999/02/22-rdf-syntax-ns#first")
    Object first();

    /** The rest of the list. */
    @Property(path = "http://www.w3.org/1999/02/22-rdf-syntax-ns#rest", owned = true)
    RdfListCell rest();
}
