package cm.linked.query;

import cm.linked.shape.PropertyDefinition;
import cm.linked.wire.DebugText;
import cm.linked.wire.PropertyPath;
import cm.linked.wire.SelectModel.Field;
import cm.linked.wire.Term;
import java.util.List;

/** Anything a select can read: a path, an expression, a sub-select, or several with {@link Linked#fields}. */
public abstract class Selection implements Exclusion {

    Selection() {}

    @Override
    public String toString() {
        Route route = SortKeys.route(this);
        return DebugText.of(this, route == null ? "" : route.path.labels());
    }

    /**
     * The fields this stands for.
     *
     * @param node the node they are read of
     */
    abstract List<Field> toFields(PropertyPath node);

    /** One field; it can be given a name. */
    public abstract static class Item extends Selection {

        Item() {}

        /** The same field under this name in the result: {@code p.bestFriend().name.as("friend")}. */
        public final Selection as(String name) {
            return new Named(this, name);
        }

        abstract Field toField();

        @Override
        final List<Field> toFields(PropertyPath node) {
            return List.of(toField(node));
        }

        private Field toField(PropertyPath node) {
            Field field = toField();
            return field.path() == null || field.path().isOf(node) ? field : ofNodeAround(field);
        }

        /** What a select on a relation reads of a node around it: one value, which is a computed field there. */
        private static Field ofNodeAround(Field field) {
            PropertyDefinition last = field.path().last();
            if (field.shared() != null) {
                throw new IllegalArgumentException("'" + field.path().labels() + "' of the node around this select "
                        + "cannot be shared as \"" + field.shared() + "\" here. Name it there, next to this select: "
                        + "the names hold through the whole query.");
            }
            boolean plain = !field.count() && field.filter() == null && field.selection() == null;
            if (last == null || !last.isSingle() || Columns.isRelation(last) || !plain) {
                throw new IllegalArgumentException(
                        (last == null ? "The node" : "'" + field.path().labels() + "' of the node")
                                + " around this select cannot be a field of it. Select it there, next to this select; here, "
                                + "properties with one literal and computed values can be used.");
            }
            return Field.computed(new Term.Path(field.path()));
        }
    }

    /** A field with a name. */
    private static final class Named extends Selection {

        private final Item item;
        private final String name;

        private Named(Item item, String name) {
            this.item = item;
            this.name = DebugText.fixed(Checks.given(name, "The name of a field"), "The name of a field");
            if (name.isEmpty()) {
                throw new IllegalArgumentException("The name of a field must not be empty.");
            }
        }

        @Override
        List<Field> toFields(PropertyPath node) {
            return List.of(item.toField(node).named(name));
        }
    }
}
