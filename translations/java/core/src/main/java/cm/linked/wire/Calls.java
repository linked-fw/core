package cm.linked.wire;

import cm.linked.wire.MutationModel.Data;
import cm.linked.wire.SelectModel.Field;
import cm.linked.wire.SelectModel.Minus;
import cm.linked.wire.SelectModel.SortKey;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.List;
import java.util.SortedSet;
import java.util.TreeSet;

/** Finds the query extensions whose functions a query calls, wherever it does. */
public final class Calls {

    private final SortedSet<String> extensions = new TreeSet<>();

    /** What is still to be looked at. It does not call itself, as data can be nested without a limit. */
    private final Deque<Object> open = new ArrayDeque<>();

    private Calls() {}

    /** The names of the extensions in a select, and in the condition on its groups, which may be {@code null}. */
    public static SortedSet<String> in(SelectModel query, Term having) {
        Calls calls = new Calls();
        calls.addAll(query.fields());
        calls.addAll(query.preloads());
        calls.addAll(query.sort());
        calls.add(having);
        return calls.about(query);
    }

    /** The names of the extensions in what says which nodes a select reads, which is all that a count has. */
    public static SortedSet<String> inNodes(SelectModel query) {
        return new Calls().about(query);
    }

    /** The names of the extensions in a write. */
    public static SortedSet<String> in(MutationModel mutation) {
        Calls calls = new Calls();
        calls.add(mutation.data());
        calls.add(mutation.where());
        return calls.found();
    }

    private SortedSet<String> about(SelectModel query) {
        add(query.where());
        addAll(query.minus());
        return found();
    }

    private void add(Object part) {
        if (part != null) {
            open.push(part);
        }
    }

    private void addAll(List<?> parts) {
        if (parts != null) {
            parts.forEach(open::push);
        }
    }

    private SortedSet<String> found() {
        while (!open.isEmpty()) {
            Object part = open.pop();
            if (part instanceof Term term) {
                look(term);
            } else if (part instanceof Field field) {
                add(field.value());
                add(field.filter() == null ? null : field.filter().condition());
                if (field.selection() != null) {
                    addAll(field.selection().fields());
                }
            } else if (part instanceof SortKey key) {
                add(key.value());
                add(key.filter() == null ? null : key.filter().condition());
            } else if (part instanceof Minus.Matching minus) {
                add(minus.condition());
            } else if (part instanceof Data.Single single) {
                add(single.term());
            } else if (part instanceof Data.Items items) {
                addAll(items.items());
            } else if (part instanceof Data.Change change) {
                addAll(change.added());
            } else if (part instanceof Data.Description description) {
                description.properties().values().forEach(open::push);
            }
        }
        return extensions;
    }

    private void look(Term term) {
        String name = term instanceof Term.Call call
                ? call.name()
                : term instanceof Term.Aggregate aggregate ? aggregate.name() : "";
        if (name.indexOf('.') > 0) {
            extensions.add(name.substring(0, name.indexOf('.')));
        }
        term.parts().forEach(open::push);
    }
}
