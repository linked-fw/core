package cm.linked.processor;

import cm.linked.processor.ValueType.Kind;
import cm.linked.processor.ValueType.Many;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** The names of what a model has for each property. */
final class ModelNames {

    /** Methods without parameters that the base classes of paths have, and every object. */
    private static final Set<String> PATH_METHODS = Set.of(
            "isDefined",
            "isNotDefined",
            "str",
            "isIri",
            "isBlank",
            "countDistinct",
            "rdfType",
            "selectAll",
            "size",
            "some",
            "none",
            "toString",
            "hashCode",
            "getClass",
            "notify",
            "notifyAll",
            "wait",
            "clone",
            "finalize");

    private static final Set<String> DATA_METHODS =
            Set.of("withId", "set", "unset", "forceUnset", "add", "remove", "self", "equals", "wait");

    private ModelNames() {}

    /** The method of a path that leads along a relation. */
    static String relation(PropertyModel property) {
        return property.member() + (PATH_METHODS.contains(property.member()) ? "_" : "");
    }

    /** The method of a description that sets the property. */
    static String setter(PropertyModel property) {
        return property.member() + (DATA_METHODS.contains(property.member()) ? "_" : "");
    }

    static String unset(PropertyModel property) {
        return "unset" + Source.capitalized(property.member());
    }

    static String add(PropertyModel property) {
        return "add" + Source.capitalized(property.member());
    }

    static String remove(PropertyModel property) {
        return "remove" + Source.capitalized(property.member());
    }

    /** Literals and lists are fields. Relations are methods, as a shape may lead to itself. */
    static boolean isField(PropertyModel property) {
        Kind kind = property.type().kind();
        return property.type().many() == Many.LIST || (kind != Kind.NODE && kind != Kind.ANY);
    }

    /** Refuses a property that needs a method another one has already. */
    static void check(ShapeModel shape) throws DeclarationException {
        Map<String, PropertyModel> relations = new HashMap<>();
        Map<String, PropertyModel> changes = new HashMap<>();
        for (PropertyModel property : shape.allProperties().values()) {
            if (!isField(property)) {
                claim(shape, relations, relation(property), property);
            }
            if (!property.disallowed()) {
                for (String name : changes(property)) {
                    claim(shape, changes, name, property);
                }
            }
        }
    }

    private static List<String> changes(PropertyModel property) {
        return property.type().shape() != null && property.type().many() == Many.SET
                ? List.of(setter(property), unset(property), add(property), remove(property))
                : List.of(setter(property), unset(property));
    }

    private static void claim(ShapeModel shape, Map<String, PropertyModel> taken, String name, PropertyModel property)
            throws DeclarationException {
        PropertyModel other = taken.putIfAbsent(name, property);
        if (other == null) {
            return;
        }
        // Report it at what this shape declares; when it declares neither, the shape it extends has the error.
        PropertyModel own = shape.properties().contains(property)
                ? property
                : shape.properties().contains(other) ? other : null;
        if (own != null) {
            throw new DeclarationException(
                    own.method(),
                    "'" + other.member() + "' and '" + property.member() + "' both need a method " + name
                            + " in the generated model. Rename the method of one; with label = \"…\" it "
                            + "keeps its name in queries.");
        }
    }
}
