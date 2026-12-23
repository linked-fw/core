package cm.linked.query;

import cm.linked.Iri;
import cm.linked.Ref;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.SortedSet;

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

    /**
     * The members of a collection in an order that is the same every time: its own, or for a set that has none, such as
     * {@code Set.of(…)}, that of their ids or texts.
     */
    static <T> List<T> ordered(Collection<? extends T> members) {
        List<T> list = new ArrayList<>(members);
        if (members instanceof Set && !(members instanceof LinkedHashSet) && !(members instanceof SortedSet)) {
            list.sort(Comparator.comparing(member -> member instanceof Ref ref ? ref.id() : String.valueOf(member)));
        }
        return list;
    }

    static int notNegative(int value, String what) {
        if (value < 0) {
            throw new IllegalArgumentException(what + " must not be negative; got " + value + ".");
        }
        return value;
    }
}
