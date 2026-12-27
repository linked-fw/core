package cm.linked.shape;

/**
 * Announces a shape to {@link ShapeRegistry}. The annotation processor generates one for each shape and lists it in
 * {@code META-INF/services}, so that every shape on the class path is found without naming it.
 */
public interface ShapeProvider {

    /** The definition of the shape. */
    ShapeDefinition shape();
}
