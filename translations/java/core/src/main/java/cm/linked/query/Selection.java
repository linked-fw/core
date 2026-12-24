package cm.linked.query;

import cm.linked.wire.DebugText;
import cm.linked.wire.SelectModel.Field;
import java.util.List;

/** Anything a select can read: a path, an expression, a sub-select, or several with {@link Linked#fields}. */
public abstract class Selection implements Exclusion {

    Selection() {}

    @Override
    public String toString() {
        Route route = SortKeys.route(this);
        return DebugText.of(this, route == null ? "" : route.path.labels());
    }

    /** The fields this stands for. */
    abstract List<Field> toFields();

    /** One field; it can be given a name. */
    public abstract static class Item extends Selection {

        Item() {}

        /** The same field under this name in the result: {@code p.bestFriend().name.as("friend")}. */
        public final Selection as(String name) {
            return new Named(this, name);
        }

        abstract Field toField();

        @Override
        final List<Field> toFields() {
            return List.of(toField());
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
        List<Field> toFields() {
            return List.of(item.toField().named(name));
        }
    }
}
