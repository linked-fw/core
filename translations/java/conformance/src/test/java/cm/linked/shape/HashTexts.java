package cm.linked.shape;

import cm.linked.shacl.NodeShape_;
import cm.linked.wire.Internals;
import cm.linked.wire.MutationModel.Data;

/** Lets the tests see the text that {@link ShapeHash} hashes. */
public final class HashTexts {

    private HashTexts() {}

    /** The text and the hash of a shape. */
    public static String[] of(ShapeSource shape) {
        String iri = shape.definition().id();
        return new String[] {
            ShapeHash.text(iri, Internals.dataOf(NodeShape_.create(ShapeData.complete(shape.definition())))),
            ShapeHash.of(shape)
        };
    }

    /** The text and the hash of data that is no real shape. */
    public static String[] of(String iri, Data.Description data) {
        return new String[] {ShapeHash.text(iri, data), ShapeHash.of(iri, data)};
    }
}
