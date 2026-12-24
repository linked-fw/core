package cm.linked.query;

import cm.linked.wire.Json;
import cm.linked.wire.SelectModel.Field;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;

/** Several selections as one, made with {@link Linked#fields}. */
public final class Fields extends Selection {

    private final List<Selection> items;

    Fields(Selection... items) {
        this.items = Collections.unmodifiableList(new ArrayList<>(Arrays.asList(items)));
    }

    /** What several callbacks select, as one. */
    @SafeVarargs
    @SuppressWarnings("varargs")
    static <N> Function<N, Selection> each(
            Function<? super N, ? extends Selection> first,
            Function<? super N, ? extends Selection> second,
            Function<? super N, ? extends Selection>... more) {
        List<Function<? super N, ? extends Selection>> all = new ArrayList<>();
        all.add(first);
        all.add(second);
        all.addAll(Arrays.asList(Checks.given(more, "The selections")));
        return node -> new Fields(all.stream()
                .map(selection -> Checks.<N, Selection>call(selection, node, "The selection"))
                .toArray(Selection[]::new));
    }

    List<Selection> items() {
        return items;
    }

    @Override
    List<Field> toFields() {
        if (items.contains(null)) {
            throw new IllegalArgumentException("fields(…) holds null. Only a select on a relation skips absent items.");
        }
        return collect();
    }

    /** The fields of a selection inside another, where absent items are left out. */
    static List<Field> nested(Selection selection) {
        return selection instanceof Fields fields ? fields.collect() : selection.toFields();
    }

    private List<Field> collect() {
        List<Field> all = new ArrayList<>();
        for (Selection item : items) {
            if (item == null) {
                continue;
            }
            all.addAll(item.toFields());
        }
        checkNames(all);
        // An object in JavaScript lists the names that are array indexes first, in ascending order.
        all.sort(Comparator.comparingLong(field -> Json.indexOf(field.name())));
        return List.copyOf(all);
    }

    /** Refuses two fields that would have one name in a result, where the second takes the place of the first. */
    static void checkNames(List<Field> fields) {
        Map<String, Field> named = new HashMap<>();
        for (Field field : fields) {
            Field other = field.name() == null ? null : named.putIfAbsent(field.name(), field);
            if (other != null) {
                throw clash(field.name(), other, field);
            }
        }
        for (Field field : fields) {
            // A path without a name is found under its first label.
            boolean plain =
                    field.name() == null && field.path() != null && field.path().length() > 0;
            Field other = plain ? named.get(field.path().segments().get(0).label()) : null;
            if (other != null) {
                throw clash(other.name(), other, field);
            }
        }
    }

    private static IllegalArgumentException clash(String name, Field one, Field other) {
        return new IllegalArgumentException("Two fields have the name \"" + name + "\" in the result: " + describe(one)
                + " and " + describe(other) + ". Give one of them another name with as(…).");
    }

    private static String describe(Field field) {
        return field.path() == null ? "a computed value" : "'" + field.path().labels() + "'";
    }
}
