package cm.linked.query;

import cm.linked.shape.PropertyDefinition;
import cm.linked.shape.ShapeDefinition;
import cm.linked.wire.Encoder;
import cm.linked.wire.Moved;
import cm.linked.wire.PropertyPath;
import cm.linked.wire.SelectModel;
import cm.linked.wire.SelectModel.Field;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.function.Predicate;
import java.util.stream.Stream;

/**
 * A selection on a shape that stands on its own: to share between queries, to put together from labels, or to send.
 * Every method gives a new set.
 *
 * <pre>{@code
 * FieldSet card = FieldSet.of(Person_.SHAPE, "name", "bestFriend.name");
 * Person_.select(card.add("hobby")).limit(10);
 * }</pre>
 */
public final class FieldSet extends Selection implements Fragment {

    private final ShapeDefinition shape;
    private final PropertyPath node;
    private final List<Field> fields;

    private FieldSet(ShapeDefinition shape, List<Field> fields) {
        this(shape, PropertyPath.start(), fields);
    }

    /** Fields of a node, where their paths start. */
    FieldSet(ShapeDefinition shape, PropertyPath node, List<Field> fields) {
        this.shape = shape;
        this.node = node;
        this.fields = List.copyOf(fields);
    }

    /** Properties by label; {@code "friends.name"} follows a relation and {@code "$type"} is the classes of a node. */
    public static FieldSet of(ShapeType<?, ?, ?, ?> shape, String... paths) {
        return of(Checks.given(shape, "The shape").queried(), paths);
    }

    /** Properties by label, of a shape found at run time, as with {@link cm.linked.shape.ShapeRegistry}. */
    public static FieldSet of(ShapeDefinition shape, String... paths) {
        return new FieldSet(shape, paths(shape, paths));
    }

    /** What a callback selects, as in a query. */
    public static <N extends NodePath<N>> FieldSet of(
            ShapeType<?, N, ?, ?> shape, Function<? super N, ? extends Selection> selection) {
        Route start = Route.start(Checks.given(shape, "The shape").definition());
        Selection selected = Checks.call(selection, shape.node(start), "The selection");
        return new FieldSet(
                shape.definition(),
                start.path,
                Checks.given(selected, "The selection").toFields(start.path));
    }

    /** Every property of a shape. */
    public static FieldSet all(ShapeType<?, ?, ?, ?> shape) {
        return all(shape, 1);
    }

    /**
     * Every property of a shape and, for a depth above 1, of the shapes its relations lead to. Each shape is written
     * out once at most.
     */
    public static FieldSet all(ShapeType<?, ?, ?, ?> shape, int depth) {
        if (depth < 1) {
            throw new IllegalArgumentException("FieldSet.all needs a depth of 1 or more; got " + depth + ".");
        }
        ShapeDefinition root = Checks.given(shape, "The shape").queried();
        return new FieldSet(root, all(root, depth, new HashSet<>(Set.of(root.id()))));
    }

    /**
     * The fields of several sets of one shape. A field that is there already is left out, and what several sets read of
     * one relation comes together in one sub-select.
     *
     * @throws IllegalArgumentException when the sets are of different shapes, or two fields have one name
     */
    public static FieldSet merge(FieldSet... sets) {
        if (sets.length == 0) {
            throw new IllegalArgumentException("FieldSet.merge needs at least one set.");
        }
        ShapeDefinition shape = sets[0].shape;
        List<Field> all = new ArrayList<>();
        for (FieldSet set : sets) {
            if (!set.shape.id().equals(shape.id())) {
                throw new IllegalArgumentException("Cannot merge field sets of different shapes: " + shape.name()
                        + " and " + set.shape.name() + ".");
            }
            all.addAll(set.toFields(sets[0].node));
        }
        return new FieldSet(shape, sets[0].node, combined(shape, List.of(sets[0].node), all));
    }

    /** The set with more paths, leaving out those it already has. */
    public FieldSet add(String... paths) {
        return add(of(shape, paths));
    }

    /** The set with the fields of another, as {@link #merge} puts them together. */
    public FieldSet add(FieldSet other) {
        List<Field> all =
                Stream.concat(fields.stream(), other.toFields(node).stream()).toList();
        return new FieldSet(shape, node, combined(shape, List.of(node), all));
    }

    /**
     * Each field once, and the fields of equal relations together.
     *
     * @param nodes the node the fields are read of, last, and those around it
     */
    private static List<Field> combined(ShapeDefinition shape, List<PropertyPath> nodes, List<Field> fields) {
        Map<String, Field> combined = new LinkedHashMap<>();
        for (Field field : fields) {
            combined.merge(own(shape, nodes, field), field, (one, other) -> both(nodes, one, other));
        }
        List<Field> all = List.copyOf(combined.values());
        Fields.checkNames(all);
        return all;
    }

    /** What tells a field from another: all that is written of it but the fields inside it. */
    private static String own(ShapeDefinition shape, List<PropertyPath> nodes, Field field) {
        SelectModel.SubSelect nested = field.selection();
        PropertyDefinition last = field.path() == null ? null : field.path().last();
        ShapeDefinition read = nested != null ? nested.shape() : last == null ? null : last.valueShape();
        Field alone = nested == null
                ? field
                : field.with(new SelectModel.SubSelect(
                        nested.shape(),
                        nested.node(),
                        List.of(),
                        nested.limit(),
                        nested.offset(),
                        nested.sort(),
                        false));
        return (read == null ? "" : read.id()) + "\n" + Encoder.encodeFields(shape, nodes, List.of(alone));
    }

    private static Field both(List<PropertyPath> nodes, Field one, Field other) {
        SelectModel.SubSelect mine = one.selection();
        SelectModel.SubSelect more = other.selection();
        if (mine == null || more == null) {
            return mine == null ? other : one;
        }
        if (mine.preload() != more.preload()) {
            throw new IllegalArgumentException("'" + one.path().labels() + "' is selected in one field set and "
                    + "preloaded for a component in another. Add the fields of the component to the select.");
        }
        List<Field> added = new Moved(more.node(), mine.node()).fields(more.fields());
        return one.with(mine.with(combined(
                mine.shape(),
                Stream.concat(nodes.stream(), Stream.of(mine.node())).toList(),
                Stream.concat(mine.fields().stream(), added.stream()).toList())));
    }

    /** The set with paths from a relation on: {@code addUnder("friends", "name", "hobby")}. */
    public FieldSet addUnder(String relation, String... paths) {
        return addUnder(relation, of(relationShape(relation), paths));
    }

    /**
     * The set with the paths of another, from a relation on. Only the paths are taken, not the names or sub-selects in
     * the other set.
     */
    public FieldSet addUnder(String relation, FieldSet other) {
        relationShape(relation);
        PropertyPath start = path(shape, relation);
        List<Field> moved = new ArrayList<>();
        for (Field field : other.fields) {
            if (field.path() == null || field.filter() != null) {
                throw new IllegalArgumentException("addUnder takes paths. Read a computed field or a filtered path of "
                        + "the relation in a callback: p." + relation + "().select(…).");
            }
            PropertyPath path = start;
            for (PropertyDefinition segment : field.path().segments()) {
                path = path.then(segment);
            }
            moved.add(plain(path));
        }
        return add(new FieldSet(shape, moved));
    }

    /** These paths in place of the present ones. */
    public FieldSet set(String... paths) {
        return of(shape, paths);
    }

    /** The set without every path that ends in one of these labels. */
    public FieldSet remove(String... labels) {
        List<String> removed = Arrays.asList(labels);
        return keep(label -> !removed.contains(label));
    }

    /** Only the paths that end in one of these labels, in their present order. */
    public FieldSet pick(String... labels) {
        return keep(Arrays.asList(labels)::contains);
    }

    /** The selection as JSON, outside a query. */
    public String toJson() {
        return Encoder.encodeFields(shape, List.of(node), fields);
    }

    @Override
    public FieldSet toFieldSet() {
        return this;
    }

    ShapeDefinition shape() {
        return shape;
    }

    /** Where the paths of the fields start. */
    PropertyPath node() {
        return node;
    }

    List<Field> fields() {
        return fields;
    }

    @Override
    List<Field> toFields(PropertyPath other) {
        return new Moved(node, other).fields(fields);
    }

    @Override
    public String toString() {
        return toJson();
    }

    private FieldSet keep(Predicate<String> label) {
        return new FieldSet(
                shape,
                node,
                fields.stream().filter(field -> label.test(lastLabel(field))).toList());
    }

    private static String lastLabel(Field field) {
        PropertyDefinition last = field.path() == null ? null : field.path().last();
        return last == null ? "" : last.label();
    }

    private ShapeDefinition relationShape(String relation) {
        ShapeDefinition reached = path(shape, relation).last().valueShape();
        if (reached == null) {
            throw new IllegalArgumentException("'" + relation + "' of " + shape.name()
                    + " leads to no known shape, so there are no properties to add under it.");
        }
        return reached;
    }

    private static List<Field> all(ShapeDefinition shape, int depth, Set<String> seen) {
        List<Field> fields = new ArrayList<>();
        for (Field field : labels(shape)) {
            ShapeDefinition related = field.path().last().valueShape();
            if (depth > 1 && related != null && seen.add(related.id())) {
                List<Field> nested = all(related, depth - 1, seen);
                fields.add(new Field(
                        field.path(),
                        null,
                        false,
                        null,
                        null,
                        new SelectModel.SubSelect(
                                related, PropertyPath.start(), nested, null, null, List.of(), false)));
            } else {
                fields.add(field);
            }
        }
        return fields;
    }

    /** Every property of a shape. */
    static List<Field> labels(ShapeDefinition shape) {
        return paths(shape, shape.labels().toArray(String[]::new));
    }

    static List<Field> paths(ShapeDefinition shape, String... paths) {
        return Checks.each("The paths", paths).stream()
                .map(path -> plain(path(shape, path)))
                .toList();
    }

    private static Field plain(PropertyPath path) {
        return new Field(path, null, false, null, null, null);
    }

    private static PropertyPath path(ShapeDefinition shape, String dotted) {
        PropertyPath path = PropertyPath.SELF;
        ShapeDefinition current = shape;
        for (String label : Checks.given(dotted, "A path").split("\\.", -1)) {
            if (current == null) {
                throw new IllegalArgumentException("Cannot follow \"" + dotted + "\": '"
                        + path.last().label() + "' leads to no known shape, so '" + label + "' is unknown.");
            }
            PropertyDefinition property = current.property(label);
            path = path.then(property);
            current = property.valueShape();
        }
        return path;
    }
}
