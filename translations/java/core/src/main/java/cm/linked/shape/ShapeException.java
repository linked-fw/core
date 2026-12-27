package cm.linked.shape;

/** A shape is declared in a way that cannot work. */
public final class ShapeException extends IllegalArgumentException {

    private static final long serialVersionUID = 1L;

    private final String label;

    ShapeException(String label, String message) {
        super(message);
        this.label = label;
    }

    /** The label of the property at fault, or {@code null} when it is the shape itself. */
    public String label() {
        return label;
    }
}
