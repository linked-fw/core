package cm.linked.query;

import cm.linked.Ref;
import cm.linked.query.Columns.Column;
import cm.linked.query.Columns.Nodes;
import cm.linked.shape.PropertyDefinition;
import cm.linked.shape.Shape;
import cm.linked.shape.ShapeDefinition;
import cm.linked.shape.Shape_;
import java.lang.invoke.MethodType;
import java.lang.reflect.Constructor;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.ParameterizedType;
import java.lang.reflect.RecordComponent;
import java.lang.reflect.Type;
import java.lang.reflect.WildcardType;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.Set;

/**
 * What the rows of a select are given as: the interface of the shape, a record, or a {@link Row}.
 *
 * @param <T> the type of a row
 */
abstract class RowType<T> {

    /** The type for rows with these columns; it refuses a type that wants something they do not have. */
    @SuppressWarnings("unchecked")
    static <T> RowType<T> of(Class<T> type, Columns columns) {
        RowType<?> found;
        if (type == Row.class) {
            found = new AsRow();
        } else if (type.isRecord()) {
            found = new AsRecord<>(type, columns);
        } else if (Shape.class.isAssignableFrom(type)) {
            found = AsShape.of(type, columns);
        } else {
            throw new IllegalArgumentException(
                    "A row can be a record, the interface of its shape, or a Row; not " + type.getName() + ".");
        }
        return (RowType<T>) found;
    }

    abstract T read(Row row);

    private static final class AsRow extends RowType<Row> {

        @Override
        Row read(Row row) {
            return row;
        }
    }

    /** The interface of the shape, which the generated model implements. */
    private static final class AsShape<T> extends RowType<T> {

        private final Class<T> type;
        private final ShapeDefinition shape;

        private AsShape(Class<T> type, ShapeDefinition shape) {
            this.type = type;
            this.shape = shape;
        }

        static <T> AsShape<T> of(Class<T> type, Columns columns) {
            ShapeDefinition shape = columns.shape();
            if (shape != null && !shape.canBe(type)) {
                throw notThis(type, shape);
            }
            // A shape made at run time has no interface, but one it extends may have.
            while (shape != null && !shape.hasResult()) {
                shape = shape.parent();
            }
            check(columns);
            return new AsShape<>(type, shape == null ? Shape_.SHAPE.definition() : shape);
        }

        /** The interface has one method for each property, so there is none for anything else. */
        private static void check(Columns columns) {
            for (var entry : columns.entries()) {
                String key = entry.getKey();
                PropertyDefinition property = property(entry.getValue());
                if (!columns.identified()
                        || property == null
                        || !property.label().equals(key)
                        || columns.shape() == null
                        || columns.shape().findProperty(key) == null
                        || key.equals("$type")) {
                    throw new IllegalArgumentException("The interface of "
                            + columns.shape().name()
                            + " has no method for '" + key + "' of this select. Read the rows with as(Row.class), or "
                            + "as a record with a component of that name.");
                } else if (entry.getValue() instanceof Nodes nodes
                        && nodes.rows().shape() != null) {
                    check(nodes.rows());
                }
            }
        }

        private static PropertyDefinition property(Column column) {
            return column instanceof Nodes nodes
                    ? nodes.property()
                    : column instanceof Columns.Values values ? values.property() : null;
        }

        @Override
        T read(Row row) {
            Object result = shape.result(row);
            if (!type.isInstance(result)) {
                throw notThis(type, shape);
            }
            return type.cast(result);
        }

        private static IllegalArgumentException notThis(Class<?> type, ShapeDefinition shape) {
            return new IllegalArgumentException("A row of " + shape.name() + " is no " + type.getSimpleName()
                    + ". Read it with as(Row.class), or as a record.");
        }
    }

    /** A record, whose components have the names of what was selected. */
    private static final class AsRecord<T> extends RowType<T> {

        private final Constructor<T> constructor;
        private final List<Component> components = new ArrayList<>();

        private record Component(String name, Class<?> container, Class<?> type) {}

        private AsRecord(Class<T> type, Columns columns) {
            List<Class<?>> types = new ArrayList<>();
            for (RecordComponent component : type.getRecordComponents()) {
                types.add(component.getType());
                Component read = component(component);
                check(type, read, columns);
                components.add(read);
            }
            try {
                constructor = type.getDeclaredConstructor(types.toArray(Class<?>[]::new));
                constructor.setAccessible(true);
            } catch (NoSuchMethodException e) {
                throw new IllegalStateException(e);
            } catch (RuntimeException e) {
                throw new IllegalArgumentException(
                        "The record " + type.getName() + " cannot be made from here. Its module must open the package: "
                                + "opens " + type.getPackageName() + " to cm.linked.core;",
                        e);
            }
        }

        private static Component component(RecordComponent component) {
            Class<?> type = component.getType();
            if (type != List.class && type != Set.class && type != Optional.class) {
                return new Component(component.getName(), null, type);
            }
            Type member = component.getGenericType() instanceof ParameterizedType generic
                    ? generic.getActualTypeArguments()[0]
                    : Object.class;
            if (member instanceof WildcardType wildcard) {
                member = wildcard.getUpperBounds()[0];
            }
            if (!(member instanceof Class<?> plain)) {
                throw new IllegalArgumentException("The component '" + component.getName() + "' of the record holds "
                        + member + ", which a row cannot give.");
            }
            return new Component(component.getName(), type, plain);
        }

        private static void check(Class<?> type, Component component, Columns columns) {
            String name = component.name();
            if (name.equals("id") && columns.identified() && columns.get(name) == null) {
                return;
            }
            Column column = columns.get(name);
            if (column == null) {
                throw new IllegalArgumentException("The record " + type.getSimpleName() + " has a component '" + name
                        + "', but the select has " + columns.keys() + ". Select it under that name, with as(\"" + name
                        + "\") if it has another.");
            }
            boolean many = component.container() == List.class || component.container() == Set.class;
            boolean several = columns.many(name);
            if (many != several && component.type() != Object.class) {
                throw new IllegalArgumentException("The component '" + name + "' of the record " + type.getSimpleName()
                        + (several
                                ? " is one value, but there can be several: use a List or a Set."
                                : " is a collection, but there is one value at most."));
            }
            if (!Values.canBe(column, component.type())) {
                throw new IllegalArgumentException("The component '" + name + "' of the record " + type.getSimpleName()
                        + " is of type " + component.type().getSimpleName() + ", but the select gives "
                        + Values.describe(column) + " there.");
            } else if (component.type().isPrimitive()
                    && column instanceof Columns.Values values
                    && !values.isRequired()) {
                throw new IllegalArgumentException("The component '" + name + "' of the record " + type.getSimpleName()
                        + " is of type " + component.type()
                        + ", which has no way to say that there is no value, and the "
                        + "shape does not require one. Use "
                        + MethodType.methodType(component.type())
                                .wrap()
                                .returnType()
                                .getSimpleName() + " or an Optional.");
            }
            boolean typed = component.type().isRecord() || Shape.class.isAssignableFrom(component.type());
            if (typed && column instanceof Nodes nodes) {
                nodes.rows().as(component.type());
            }
        }

        @Override
        T read(Row row) {
            Object[] values = new Object[components.size()];
            for (int i = 0; i < values.length; i++) {
                values[i] = value(row, components.get(i));
            }
            try {
                return constructor.newInstance(values);
            } catch (InvocationTargetException e) {
                if (e.getCause() instanceof RuntimeException problem) {
                    throw problem;
                } else if (e.getCause() instanceof Error error) {
                    throw error;
                }
                throw new IllegalStateException(e.getCause());
            } catch (ReflectiveOperationException e) {
                throw new IllegalStateException(e);
            }
        }

        private static Object value(Row row, Component component) {
            String name = component.name();
            if (name.equals("id") && !row.keys().contains(name)) {
                return component.type() == Ref.class
                        ? Ref.of(row.id())
                        : Values.convert(name, row.id(), component.type());
            } else if (component.container() == List.class) {
                return row.getList(name, component.type());
            } else if (component.container() == Set.class) {
                return row.getSet(name, component.type());
            } else if (component.container() == Optional.class) {
                return Optional.ofNullable(row.get(name, component.type()));
            }
            return row.get(name, component.type());
        }
    }
}
