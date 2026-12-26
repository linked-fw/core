package cm.linked.shape;

/** What names a shape in code: its generated model, {@code Person_.SHAPE}, or its {@link ShapeDefinition}. */
public interface ShapeSource {

    /** The metadata of the shape. */
    ShapeDefinition definition();
}
