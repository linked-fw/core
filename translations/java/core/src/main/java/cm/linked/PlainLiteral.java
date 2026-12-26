package cm.linked;

/** A literal that is only its text and its datatype. */
record PlainLiteral(String text, String datatype) implements TypedLiteral {

    PlainLiteral {
        if (text == null) {
            throw new IllegalArgumentException("A typed literal needs a text; it may be empty.");
        } else if (datatype == null || datatype.isEmpty()) {
            throw new IllegalArgumentException("A typed literal needs the IRI of its datatype.");
        }
    }

    @Override
    public String toString() {
        return text;
    }
}
