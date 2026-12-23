package cm.linked.query;

import cm.linked.Iri;
import java.util.LinkedHashSet;
import java.util.List;

/** Checks of arguments, with messages that say what to do. */
final class Checks {

    private Checks() {}

    static <T> T given(T value, String what) {
        if (value == null) {
            throw new IllegalArgumentException(what + " must not be null.");
        }
        return value;
    }

    /** Graph names without repeats, each an absolute IRI. */
    static List<String> graphs(String... names) {
        if (names.length == 0) {
            throw new IllegalArgumentException("from(…) needs at least one graph name.");
        }
        LinkedHashSet<String> graphs = new LinkedHashSet<>();
        for (String name : names) {
            graphs.add(absoluteIri(name, "a graph name"));
        }
        return List.copyOf(graphs);
    }

    static String absoluteIri(String iri, String what) {
        if (iri == null || !Iri.isAbsolute(iri)) {
            throw new IllegalArgumentException(what + " must be an absolute IRI; got \"" + iri + "\".");
        }
        return iri;
    }

    /** The transaction to run in, given the one a query already runs in. */
    static String transaction(String current, String id) {
        if (id == null || id.isEmpty()) {
            throw new IllegalArgumentException("A transaction id must not be empty.");
        }
        if (current != null && !current.equals(id)) {
            throw new IllegalStateException(
                    "This query already runs in transaction \"" + current + "\"; it cannot run in \"" + id + "\" too.");
        }
        return id;
    }

    static int notNegative(int value, String what) {
        if (value < 0) {
            throw new IllegalArgumentException(what + " must not be negative; got " + value + ".");
        }
        return value;
    }
}
