package cm.linked.wire;

import cm.linked.query.Query;
import cm.linked.wire.MutationModel.Data;
import java.util.function.BiFunction;
import java.util.function.Function;
import java.util.function.UnaryOperator;

/**
 * What the library needs of its own queries and does not offer to others. It is here, and in no public method of a query,
 * because the module does not export this package.
 */
public final class Internals {

    private static volatile Function<Object, Data.Description> data;
    private static volatile UnaryOperator<Object> keepingIncoming;
    private static volatile BiFunction<Object, Object, Object> reader;

    private Internals() {}

    /** The class of queries calls this when it is loaded, so before there is one to ask about. */
    public static void connect(
            Function<Object, Data.Description> dataOf,
            UnaryOperator<Object> keeping,
            BiFunction<Object, Object, Object> read) {
        data = dataOf;
        keepingIncoming = keeping;
        reader = read;
    }

    /** What a {@link cm.linked.query.Mutation} writes, after it was checked. */
    public static Data.Description dataOf(Object mutation) {
        return data.apply(mutation);
    }

    /** The same delete, which keeps the links of other nodes to the deleted ones: for a node that is written again. */
    @SuppressWarnings("unchecked")
    public static <Q> Q keepingIncoming(Q delete) {
        return (Q) keepingIncoming.apply(delete);
    }

    /** What a query reads an answer as. */
    @SuppressWarnings("unchecked")
    public static <R> R read(Query<R> query, Object answer) {
        return (R) reader.apply(query, answer);
    }
}
