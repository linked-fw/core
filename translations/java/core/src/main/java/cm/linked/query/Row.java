package cm.linked.query;

import cm.linked.shape.Shape;
import cm.linked.shape.ShapeDefinition;
import cm.linked.storage.LinkedStorage;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

/**
 * One node of an answer, with what was selected of it by name.
 *
 * <p>A select of {@code Person_} gives rows as the interface {@code Person}, which is the better way to read one. This
 * is what a grouped select and a {@link DynamicShape} give, and any other with {@code as(Row.class)}.
 *
 * <p>A value is a {@code String}, a {@code Boolean}, a {@code Long} (a {@code BigInteger} when it is larger), a {@code
 * BigDecimal}, a {@code Double}, an {@code Instant} or a {@code LocalDate}, by the datatype of the property. A node is a
 * row itself, and a property with several values is a list. No value is {@code null}, or an empty list.
 */
public final class Row implements NodeReference {

    private final String id;
    private final Columns columns;
    private final Map<String, Object> values;

    Row(String id, Columns columns, Map<String, Object> values) {
        this.id = id;
        this.columns = columns;
        this.values = Collections.unmodifiableMap(values);
    }

    /**
     * The id of the node.
     *
     * @throws IllegalStateException for a group, which is no node
     */
    public String id() {
        if (id == null) {
            throw new IllegalStateException("This row is a group of nodes, so it has no id.");
        }
        return id;
    }

    /**
     * The row behind a node of an answer, such as a {@code Person}.
     *
     * @throws IllegalArgumentException for a node that did not come from an answer
     */
    public static Row of(Shape node) {
        if (node instanceof RowView view) {
            return view.$row();
        }
        throw new IllegalArgumentException("Only a node of an answer has a row.");
    }

    /** The shape that was read, or {@code null} for a node of which only the id is known. */
    ShapeDefinition shape() {
        return columns.shape();
    }

    /**
     * The row as plain maps and lists, for code that writes JSON or a template: {@code id}, unless it is a group, and what
     * was selected. Dates and numbers stay as they are.
     */
    public Map<String, Object> toMap() {
        Map<String, Object> plain = new LinkedHashMap<>();
        if (id != null) {
            plain.put("id", id);
        }
        values.forEach((key, value) -> plain.put(key, plain(value)));
        return plain;
    }

    private static Object plain(Object value) {
        if (value instanceof Row row) {
            return row.toMap();
        } else if (value instanceof List<?> many) {
            return new ArrayList<>(many.stream().map(Row::plain).toList());
        } else if (value instanceof Changed changed) {
            Map<String, Object> both = new LinkedHashMap<>();
            both.put("added", plain(changed.added()));
            both.put("removed", plain(changed.removed()));
            return both;
        }
        return value;
    }

    /** The names of what was selected. */
    public Set<String> keys() {
        return values.keySet();
    }

    /**
     * What was selected under this name.
     *
     * @throws IllegalStateException when nothing was
     */
    public Object get(String key) {
        if (!values.containsKey(key)) {
            throw new IllegalStateException("'" + key + "' was not selected. This row has " + values.keySet()
                    + "; add it to the select to read it.");
        }
        return values.get(key);
    }

    /**
     * One value as a type: a type of number, a date, a {@code String}, a {@code Boolean}, {@link cm.linked.Ref}, the
     * interface of a shape or a record.
     *
     * @throws IllegalStateException when it was not selected, or the type is a primitive one and there is no value
     * @throws AnswerException when it is not of this type
     */
    public <T> T get(String key, Class<T> type) {
        Object value = get(key);
        if (value == null && type.isPrimitive()) {
            throw new IllegalStateException("'" + key + "' of <" + id + "> has no value, which " + type
                    + " cannot say. Declare the class of it, such as Integer, to get null."
                    + (LinkedStorage.getDatasets().size() > 1
                            ? " When that node is kept in another dataset, read it from there by its id."
                            : ""));
        }
        return Values.convert(key, value, type);
    }

    /**
     * All values as a type, in the order of the answer.
     *
     * @throws IllegalStateException when it was not selected, or this is the answer to a write that added or removed some
     */
    public <T> List<T> getList(String key, Class<T> type) {
        return Values.list(key, several(key), type);
    }

    /** As {@link #getList}, with each value once. */
    public <T> Set<T> getSet(String key, Class<T> type) {
        return Values.set(key, several(key), type);
    }

    /** Only the answer to a write has something else than a list for a property with several values. */
    private Object several(String key) {
        Object value = get(key);
        if (value instanceof Changed || value == null && columns.many(key)) {
            throw new IllegalStateException("The answer to a write does not say what '" + key + "' holds now, as "
                    + (value == null
                            ? "it was cleared or computed"
                            : "nodes were added or removed: get(\"" + key + "\") has those")
                    + ". Read the node to know.");
        }
        return value;
    }

    /**
     * The row as a record with a component for each name it wants, or as the interface of its shape.
     *
     * @throws IllegalArgumentException when the type wants something that was not selected
     */
    public <T> T as(Class<T> type) {
        return columns.as(type).read(this);
    }

    @Override
    public boolean equals(Object other) {
        return other instanceof Row row && Objects.equals(id, row.id) && values.equals(row.values);
    }

    @Override
    public int hashCode() {
        return Objects.hash(id, values);
    }

    /** The id and the values. */
    @Override
    public String toString() {
        return (id == null ? "" : "<" + id + "> ") + values;
    }
}
