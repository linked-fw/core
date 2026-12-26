package cm.linked.query;

import cm.linked.Iri;
import cm.linked.Ref;
import cm.linked.wire.DebugText;
import cm.linked.wire.Encoder;
import cm.linked.wire.SelectModel;
import java.math.BigDecimal;
import java.math.BigInteger;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.SortedSet;
import java.util.function.Function;

/** Checks of arguments, with messages that say what to do. */
final class Checks {

    /** The greatest whole number up to which a double holds each one. */
    private static final long MOST = (1L << 53) - 1;

    private static final Set<Class<?>> CONSTANT = Set.of(
            Byte.class,
            Short.class,
            Integer.class,
            Long.class,
            Float.class,
            Double.class,
            BigInteger.class,
            BigDecimal.class);

    private Checks() {}

    /** Refuses a select with shared names, where only its nodes count and the names would be lost. */
    static SelectModel unshared(SelectModel query) {
        Encoder.sharedName(query).ifPresent(name -> {
            throw new IllegalArgumentException(
                    "The paths of this select that are shared as \"" + name + "\" have no form "
                            + "in a count or an ask. Compare them in where, such as p.hobby.eq(p.bestFriend().hobby).");
        });
        return query;
    }

    static <T> T given(T value, String what) {
        if (value == null) {
            throw new IllegalArgumentException(what + " must not be null.");
        }
        return value;
    }

    /** Graph names without repeats, each an absolute IRI. */
    static List<String> graphs(String... names) {
        if (names != null && names.length == 0) {
            throw new IllegalArgumentException("from(…) needs at least one graph name.");
        }
        given(names, "The graph names");
        LinkedHashSet<String> graphs = new LinkedHashSet<>();
        for (String name : names) {
            graphs.add(absoluteIri(name, "a graph name"));
        }
        return List.copyOf(graphs);
    }

    static String absoluteIri(String iri, String what) {
        if (iri == null || !Iri.isAbsolute(DebugText.fixed(iri, what))) {
            throw new IllegalArgumentException(what + " must be an absolute IRI; got \"" + iri + "\".");
        }
        return iri;
    }

    /**
     * The members of a collection in an order that is the same every time: its own, or for a set that has none, such as
     * {@code Set.of(…)}, that of their ids or texts.
     */
    static <T> List<T> ordered(Collection<? extends T> members) {
        List<T> list = new ArrayList<>(given(members, "The collection"));
        if (members instanceof Set && !(members instanceof LinkedHashSet) && !(members instanceof SortedSet)) {
            list.sort(Comparator.comparing(
                    member -> Ids.plain(member) instanceof Ref ref ? ref.id() : String.valueOf(member)));
        }
        return list;
    }

    /** A number of nodes to read or skip, which JSON can hold exactly. */
    static long count(long value, String what) {
        if (value < 0) {
            throw new IllegalArgumentException(what + " must not be negative; got " + value + ".");
        } else if (value > MOST) {
            throw new IllegalArgumentException(what + " must not be above " + MOST + "; got " + value + ".");
        }
        return value;
    }

    /** What a callback gives for a subject. */
    static <T, R> R call(Function<? super T, ? extends R> callback, T subject, String what) {
        return given(callback, what).apply(subject);
    }

    /** The members of an array, none of them missing. */
    @SafeVarargs
    @SuppressWarnings("varargs")
    static <T> List<T> each(String what, T... members) {
        given(members, what);
        for (T member : members) {
            if (member == null) {
                throw new IllegalArgumentException(what + " hold null.");
            }
        }
        return List.of(members);
    }

    /**
     * A number that does not change any more. A type that is not known to be constant, such as {@code AtomicLong}, is
     * read now, with every digit it shows.
     */
    static Number fixed(Number number) {
        if (CONSTANT.contains(number.getClass())) {
            return number;
        }
        try {
            return new BigDecimal(number.toString());
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException(
                    "The " + number.getClass().getName() + " " + number + " is not a number that can be written.", e);
        }
    }
}
