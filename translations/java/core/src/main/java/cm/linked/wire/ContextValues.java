package cm.linked.wire;

import cm.linked.Ref;
import java.util.IdentityHashMap;
import java.util.Map;
import java.util.function.Supplier;

/**
 * The nodes that contexts stand for while one query is executed. Each is looked up once, on the thread of the caller,
 * where its request or session is known; the query may be sent from another.
 */
public final class ContextValues {

    private static final ThreadLocal<ContextValues> CURRENT = new ThreadLocal<>();

    private final Object query;
    private final Map<Supplier<Ref>, Ref> known = new IdentityHashMap<>();
    private boolean notReady;

    private ContextValues(Object query) {
        this.query = query;
    }

    /** The values for this query: those that were looked up for it before, or new ones. */
    public static ContextValues of(Object query) {
        ContextValues current = CURRENT.get();
        return current != null && current.query == query ? current : new ContextValues(query);
    }

    /** What a context stands for, or {@code null}. */
    public static Ref lookUp(Supplier<Ref> context) {
        ContextValues current = CURRENT.get();
        if (current == null) {
            return Encoder.unfilled(context);
        }
        // The lookup may execute a query of its own.
        if (!current.known.containsKey(context)) {
            current.known.put(context, Encoder.unfilled(context));
        }
        return current.known.get(context);
    }

    /** A dataset says so when it did not send a read, as a context has no value. */
    public static void sayNotReady() {
        if (CURRENT.get() != null) {
            CURRENT.get().notReady = true;
        }
    }

    /** Whether the query was not sent, as a context has no value. */
    public boolean notReady() {
        return notReady;
    }

    /** Runs code that finds these values. */
    public <T> T run(Supplier<T> code) {
        ContextValues before = CURRENT.get();
        CURRENT.set(this);
        try {
            return code.get();
        } finally {
            if (before == null) {
                CURRENT.remove();
            } else {
                CURRENT.set(before);
            }
        }
    }
}
