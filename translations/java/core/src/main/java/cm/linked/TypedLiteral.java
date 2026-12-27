package cm.linked;

/**
 * A literal of a datatype that Java has no value for: a text and the IRI of its datatype.
 *
 * <pre>{@code
 * b.code.eq(TypedLiteral.of("A-1", "https://example.org/field/code"))
 * }</pre>
 *
 * <p>A type of your own can be one, and a property of a shape can have that type:
 *
 * <pre>{@code
 * record Code(String text) implements TypedLiteral {
 *     public String datatype() {
 *         return "https://example.org/field/code";
 *     }
 * }
 * }</pre>
 */
public interface TypedLiteral {

    /** The value as text. It is written as it is, and may be empty. */
    String text();

    /** The full IRI of the datatype. It is written as it is. */
    String datatype();

    /** A literal with this text and datatype. */
    static TypedLiteral of(String text, String datatype) {
        return new PlainLiteral(text, datatype);
    }
}
