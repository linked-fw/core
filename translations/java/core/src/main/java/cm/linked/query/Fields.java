package cm.linked.query;

import cm.linked.wire.Json;
import cm.linked.wire.SelectModel.Field;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Several selections as one, made with {@link Linked#fields}. */
public final class Fields extends Selection {

    private final List<Selection> items;

    Fields(Selection... items) {
        this.items = Collections.unmodifiableList(new ArrayList<>(Arrays.asList(items)));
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
        Set<String> names = new HashSet<>();
        for (Selection item : items) {
            if (item == null) {
                continue;
            }
            for (Field field : item.toFields()) {
                if (field.name() != null && !names.add(field.name())) {
                    throw new IllegalArgumentException("Two fields have the name \"" + field.name() + "\".");
                }
                all.add(field);
            }
        }
        // An object in JavaScript lists the names that are array indexes first, in ascending order.
        all.sort(Comparator.comparingLong(field -> Json.indexOf(field.name())));
        return List.copyOf(all);
    }
}
