package cm.linked;

/** A prefixed name uses a prefix that is not in the map in use. */
public final class UnknownPrefixException extends IllegalArgumentException {

    private static final long serialVersionUID = 1L;

    private final String prefix;
    private final String value;

    UnknownPrefixException(String prefix, String value) {
        super("Unknown prefix \"" + prefix + "\" in \"" + value + "\". Add it to the map of the application, "
                + "Prefix.load(Map.of(\"" + prefix + "\", \"https://…\")), or write the full IRI.");
        this.prefix = prefix;
        this.value = value;
    }

    /** The prefix that is not in the map. */
    public String prefix() {
        return prefix;
    }

    /** What should have been expanded. */
    public String value() {
        return value;
    }
}
