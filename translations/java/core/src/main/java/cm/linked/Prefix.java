package cm.linked;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.regex.Pattern;

/**
 * The prefixes of the application, which make {@code "ex:moa"} a name for {@code https://example.org/moa} wherever the
 * DSL takes an id as a string. No ontology registers one: the application loads its own map, once, at the start.
 *
 * <pre>{@code
 * Prefix.load(Map.of("ex", "https://example.org/", "schema", Schema.NAMESPACE));
 * }</pre>
 *
 * <p>The methods that read a prefix also take a map, for code that works for another application.
 */
public final class Prefix {

    /** The names of prefixes in SPARQL and Turtle, in ASCII, or nothing for the prefix {@code :}. */
    private static final Pattern NAME = Pattern.compile("(?:[A-Za-z](?:[A-Za-z0-9_.-]*[A-Za-z0-9_-])?)?");

    private static final Pattern LOCAL_NAME = Pattern.compile("(?:[A-Za-z0-9_:](?:[A-Za-z0-9_:.-]*[A-Za-z0-9_:-])?)?");

    private static volatile Map<String, String> inUse = Map.of();

    private Prefix() {}

    /**
     * Makes this the map in use, in place of the one before.
     *
     * @throws IllegalArgumentException when a prefix is no name for one, or a namespace is empty; the map in use then
     *     stays
     */
    public static synchronized void load(Map<String, String> prefixes) {
        Map<String, String> loaded = new LinkedHashMap<>();
        Objects.requireNonNull(prefixes, "The prefixes must not be null.").forEach((prefix, namespace) -> {
            check(prefix, namespace);
            loaded.put(prefix, namespace);
        });
        inUse = Collections.unmodifiableMap(loaded);
    }

    /** Adds one prefix, in place of the namespace it had. */
    public static synchronized void add(String prefix, String namespace) {
        check(prefix, namespace);
        Map<String, String> changed = new LinkedHashMap<>(inUse);
        changed.remove(prefix);
        changed.put(prefix, namespace);
        inUse = Collections.unmodifiableMap(changed);
    }

    /** Takes a prefix away, if it is there. */
    public static synchronized void delete(String prefix) {
        Map<String, String> changed = new LinkedHashMap<>(inUse);
        changed.remove(prefix);
        inUse = Collections.unmodifiableMap(changed);
    }

    /** Takes every prefix away. */
    public static void clear() {
        load(Map.of());
    }

    /** The map in use. It does not change with later calls. */
    public static Map<String, String> toMap() {
        return inUse;
    }

    /** The namespace of a prefix. */
    public static Optional<String> getFullUri(String prefix) {
        return getFullUri(prefix, inUse);
    }

    /** The namespace of a prefix in a map. */
    public static Optional<String> getFullUri(String prefix, Map<String, String> prefixes) {
        return Optional.ofNullable(prefixes.get(prefix));
    }

    /** The prefix of a namespace, or of the namespace that an IRI is in. */
    public static Optional<String> getPrefix(String iri) {
        return getPrefix(iri, inUse);
    }

    /** The prefix in a map of a namespace, or of the namespace that an IRI is in. */
    public static Optional<String> getPrefix(String iri, Map<String, String> prefixes) {
        return Optional.ofNullable(match(iri, prefixes)).map(Map.Entry::getKey);
    }

    /** The short form of an IRI, when there is a prefix for it and the rest can be written after one. */
    public static Optional<String> toPrefixed(String iri) {
        return toPrefixed(iri, inUse);
    }

    /** The short form of an IRI with the prefixes of a map. */
    public static Optional<String> toPrefixed(String iri, Map<String, String> prefixes) {
        Map.Entry<String, String> match = match(iri, prefixes);
        if (match == null) {
            return Optional.empty();
        }
        String local = iri.substring(match.getValue().length());
        // Anything else would end the name early where it is read, and be taken for a comment or a path.
        return LOCAL_NAME.matcher(local).matches() ? Optional.of(match.getKey() + ":" + local) : Optional.empty();
    }

    /** The short form of an IRI, or the IRI itself when there is none. */
    public static String toPrefixedIfPossible(String iri) {
        return toPrefixed(iri).orElse(iri);
    }

    /**
     * Whether a string is a full IRI and no prefixed name: it has {@code ://} in it, or starts with a scheme that is
     * written without slashes, such as {@code urn:}.
     */
    public static boolean isFullIri(String value) {
        return Iri.looksFull(value);
    }

    /**
     * The full IRI of a prefixed name. A string that is a full IRI already stays as it is.
     *
     * @throws UnknownPrefixException when the map in use does not have the prefix, or the string has none
     */
    public static String toFull(String value) {
        return toFull(value, inUse);
    }

    /**
     * The full IRI of a prefixed name, with the prefixes of a map.
     *
     * @throws UnknownPrefixException when the map does not have the prefix, or the string has none
     */
    public static String toFull(String value, Map<String, String> prefixes) {
        if (isFullIri(value)) {
            return value;
        }
        int colon = value.indexOf(':');
        String prefix = colon < 0 ? value : value.substring(0, colon);
        String namespace = colon < 0 ? null : prefixes.get(prefix);
        if (namespace == null) {
            throw new UnknownPrefixException(prefix, value);
        }
        return namespace + value.substring(colon + 1);
    }

    /** Whether this can be written before the colon. */
    static boolean isName(String prefix) {
        return NAME.matcher(prefix).matches();
    }

    private static void check(String prefix, String namespace) {
        if (prefix == null || !isName(prefix)) {
            throw new IllegalArgumentException("\"" + prefix + "\" cannot be a prefix: it takes ASCII letters, digits, "
                    + "_, - and dots, and starts with a letter.");
        }
        if (namespace == null || namespace.isEmpty()) {
            throw new IllegalArgumentException("The prefix \"" + prefix + "\" needs a namespace.");
        }
    }

    /** The first namespace that the IRI starts with. Of two prefixes for one namespace, the later counts. */
    private static Map.Entry<String, String> match(String iri, Map<String, String> prefixes) {
        Map.Entry<String, String> found = null;
        for (Map.Entry<String, String> entry : prefixes.entrySet()) {
            boolean matches = found == null
                    ? iri.startsWith(entry.getValue())
                    : found.getValue().equals(entry.getValue());
            if (matches || iri.equals(entry.getValue())) {
                found = entry;
            }
        }
        return found;
    }
}
