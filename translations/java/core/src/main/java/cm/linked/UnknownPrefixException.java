package cm.linked;

/** A prefixed name uses a prefix that is not registered. */
public final class UnknownPrefixException extends IllegalArgumentException {

    private static final long serialVersionUID = 1L;

    UnknownPrefixException(String prefix, String name) {
        super("Unknown prefix \"" + prefix + "\" in \"" + name + "\". Register it with Prefixes.register(\"" + prefix
                + "\", \"https://…\"), or write the full IRI.");
    }
}
