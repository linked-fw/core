package cm.linked.query;

import cm.linked.shape.PropertyDefinition;
import cm.linked.shape.ShapeDefinition;
import cm.linked.wire.Depth;
import cm.linked.wire.Encoder;
import cm.linked.wire.PropertyPath;
import cm.linked.wire.SelectModel;
import cm.linked.wire.SelectModel.Field;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.function.Predicate;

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
    private final List<Field> fields;

    FieldSet(ShapeDefinition shape, List<Field> fields) {
        this.shape = shape;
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
        return new FieldSet(
                shape.definition(),
                Checks.given(
                                Checks.<N, Selection>call(
                                        selection, shape.node(Route.start(shape.definition())), "The selection"),
                                "The selection")
                        .toFields());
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
     * The fields of several sets of one shape, each path once.
     *
     * @throws IllegalArgumentException when the sets are of different shapes, or hold two different computed fields
     */
    public static FieldSet merge(FieldSet... sets) {
        if (sets.length == 0) {
            throw new IllegalArgumentException("FieldSet.merge needs at least one set.");
        }
        ShapeDefinition shape = sets[0].shape;
        List<Field> merged = new ArrayList<>();
        Map<String, Field> seen = new HashMap<>();
        for (FieldSet set : sets) {
            if (!set.shape.id().equals(shape.id())) {
                throw new IllegalArgumentException("Cannot merge field sets of different shapes: " + shape.name()
                        + " and " + set.shape.name() + ".");
            }
            for (Field field : set.fields) {
                boolean unseen = field.path() == null
                        ? addsComputed(shape, merged, field)
                        : addsPath(
                                seen.putIfAbsent(field.path().labels() + (field.count() ? ":count" : ""), field),
                                field);
                if (unseen) {
                    merged.add(field);
                }
            }
        }
        Fields.checkNames(merged);
        return new FieldSet(shape, merged);
    }

    /** The set with more paths, leaving out those it already has. */
    public FieldSet add(String... paths) {
        return add(of(shape, paths));
    }

    /** The set with the fields of another, leaving out the paths it already has. */
    public FieldSet add(FieldSet other) {
        Map<String, Field> present = new HashMap<>();
        fields.stream()
                .filter(field -> field.path() != null)
                .forEach(field -> present.putIfAbsent(field.path().labels(), field));
        List<Field> longer = new ArrayList<>(fields);
        other.fields.stream()
                .filter(field -> field.path() == null
                        ? addsComputed(shape, fields, field)
                        : addsPath(present.get(field.path().labels()), field))
                .forEach(longer::add);
        Fields.checkNames(longer);
        return new FieldSet(shape, longer);
    }

    /** Whether a path is new. One that is there with another filter cannot be added, nor left out unnoticed. */
    private static boolean addsPath(Field present, Field path) {
        if (present != null && !Depth.guard(() -> Objects.equals(present.filter(), path.filter()))) {
            throw new IllegalArgumentException(
                    "Field sets that are put together cannot filter one path in two ways, as " + "they do '"
                            + path.path().labels() + "'. Read both in one FieldSet.of(shape, p -> fields(…)).");
        }
        return present == null;
    }

    /** Whether a computed field is new. Sets that meet hold one at most: nothing tells two of them apart. */
    private static boolean addsComputed(ShapeDefinition shape, List<Field> present, Field computed) {
        Optional<Field> first =
                present.stream().filter(field -> field.path() == null).findFirst();
        if (first.isEmpty()) {
            return true;
        }
        String known = Encoder.encodeFields(shape, List.of(first.get()));
        if (!known.equals(Encoder.encodeFields(shape, List.of(computed)))) {
            throw new IllegalArgumentException("Field sets that are put together hold one computed field at most. Name "
                    + "all computed fields in one FieldSet.of(shape, p -> fields(…)).");
        }
        return false;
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
        return Encoder.encodeFields(shape, fields);
    }

    @Override
    public FieldSet toFieldSet() {
        return this;
    }

    ShapeDefinition shape() {
        return shape;
    }

    @Override
    List<Field> toFields() {
        return fields;
    }

    @Override
    public String toString() {
        return toJson();
    }

    private FieldSet keep(Predicate<String> label) {
        return new FieldSet(
                shape,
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
                        new SelectModel.SubSelect(related, nested, null, null, List.of(), false)));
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
