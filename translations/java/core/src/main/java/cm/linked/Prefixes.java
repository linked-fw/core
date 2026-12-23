package cm.linked;

import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

/**
 * The prefixes of the application: {@code Prefixes.register("ex", "https://example.org/")} makes {@code "ex:moa"} a name
 * for {@code https://example.org/moa} wherever the DSL takes an id as a string.
 */
public final class Prefixes {

    private static final Map<String, String> NAMESPACES = new ConcurrentHashMap<>();

    private Prefixes() {}

    /** Registers a prefix, replacing the namespace it had. */
    public static void register(String prefix, String namespace) {
        NAMESPACES.put(Objects.requireNonNull(prefix, "prefix"), Objects.requireNonNull(namespace, "namespace"));
    }

    /** The namespace of a prefix. */
    public static Optional<String> namespace(String prefix) {
        return Optional.ofNullable(NAMESPACES.get(prefix));
    }

    /**
     * The full IRI of a prefixed name. A string that is a full IRI already stays as it is.
     *
     * @throws UnknownPrefixException when the prefix is not registered, or the string has none
     */
    public static String expand(String iriOrPrefixedName) {
        if (Iri.looksFull(iriOrPrefixedName)) {
            return iriOrPrefixedName;
        }
        int colon = iriOrPrefixedName.indexOf(':');
        String prefix = colon < 0 ? iriOrPrefixedName : iriOrPrefixedName.substring(0, colon);
        String namespace = colon < 0 ? null : NAMESPACES.get(prefix);
        if (namespace == null) {
            throw new UnknownPrefixException(prefix, iriOrPrefixedName);
        }
        return namespace + iriOrPrefixedName.substring(colon + 1);
    }
}
