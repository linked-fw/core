package cm.linked.shape;

import java.lang.System.Logger.Level;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Turns the options of a property into its metadata: fills in what an inherited property already says, and refuses what
 * cannot work.
 */
final class PropertyRules {

    private static final System.Logger LOG = System.getLogger(PropertyRules.class.getName());

    private static final Set<String> RESERVED = Set.of("and", "or", "not");

    /** What was warned of already. */
    private static final Set<String> WARNED = ConcurrentHashMap.newKeySet();

    private PropertyRules() {}

    static PropertyDefinition.Builder complete(
            PropertyDefinition.Builder options, String shapeName, ShapeDefinition parent) {
        String label = options.label;
        checkLabel(label);
        if (options.path == null) {
            throw new ShapeException(label, "Property '" + label + "' of " + shapeName + " needs a path.");
        }
        PropertyDefinition inherited = parent == null ? null : parent.findProperty(label);
        PropertyDefinition.Builder property = options;
        if (options.list) {
            checkList(options);
        }
        if (inherited != null) {
            checkListOverride(shapeName, options, inherited);
            inherit(property, inherited);
        }
        if (property.list) {
            if (property.listMemberKind == null) {
                property.listMemberKind = property.nodeKind;
            }
            property.nodeKind = null;
            if (!isDisallowed(inherited)) {
                property.maxCount = 1;
            }
            property.contains = true;
            property.valueShape = ShapeDefinition.listShape();
        }
        if (property.inferredDatatype != null
                && !property.list
                && property.datatype == null
                && property.valueClass == null
                && property.valueShape == null) {
            property.datatype = property.inferredDatatype;
        }
        if (property.inferredSingle && property.maxCount == null) {
            property.maxCount = 1;
        }
        if (property.contains && property.valueShape == null) {
            throw new ShapeException(
                    label,
                    "Property '" + label + "' of " + shapeName + " owns its values, so it needs their shape: ownership "
                            + "follows it to what they own in turn.");
        }
        if (inherited != null) {
            checkNarrows(shapeName, property, inherited, parent);
        } else {
            refuse(shapeName, label, takenPath(property, parent));
        }
        return property;
    }

    static PropertyDefinition.Builder disallowed(String label, String shapeName, ShapeDefinition parent) {
        PropertyDefinition inherited = parent == null ? null : parent.findProperty(label);
        if (inherited == null) {
            throw new ShapeException(
                    label, "Cannot disallow '" + label + "' on " + shapeName + ": it inherits no such property.");
        }
        PropertyDefinition.Builder property = inherited.copy().maxCount(0);
        if (inherited.deactivated()) {
            // That there is no value is active, unlike what it says about one.
            property.deactivated = false;
            property.minCount = null;
            property.hasValue = null;
            property.equalTo = null;
        }
        checkNarrows(shapeName, property, inherited, parent);
        return property;
    }

    /** Whether a property takes no value. One that is declared again keeps that, unless it says otherwise. */
    private static boolean isDisallowed(PropertyDefinition inherited) {
        return inherited != null && Integer.valueOf(0).equals(inherited.maxCount());
    }

    static ShapeException invalidOverride(String shapeName, String label, String reason) {
        return new ShapeException(label, "Invalid override " + shapeName + "." + label + ": " + reason + ".");
    }

    static void checkLabel(String label) {
        if (label.startsWith("$")) {
            throw new ShapeException(
                    label,
                    "Property label '" + label
                            + "' is reserved: names with a $ are facts about the node itself. Rename "
                            + "the property; its path can stay the same.");
        }
        if (RESERVED.contains(label)) {
            throw new ShapeException(
                    label,
                    "Property label '" + label + "' is reserved: and, or and not combine conditions. Rename the "
                            + "property; its path can stay the same.");
        }
        if (label.isEmpty() || label.indexOf('.') >= 0) {
            throw new ShapeException(label, "Property label '" + label + "' must not be empty or contain a dot.");
        }
    }

    private static void checkList(PropertyDefinition.Builder options) {
        List<String> stated = listConflicts(options);
        if (!stated.isEmpty()) {
            throw new ShapeException(
                    options.label,
                    "The list property '" + options.label + "' cannot also declare " + String.join(", ", stated)
                            + ": its value is one rdf:List, whose members are literals or node references.");
        }
    }

    private static void checkListOverride(
            String shapeName, PropertyDefinition.Builder options, PropertyDefinition inherited) {
        if (inherited.list()) {
            List<String> stated = listConflicts(options);
            if (!stated.isEmpty()) {
                throw invalidOverride(
                        shapeName,
                        options.label,
                        "the inherited property is a list, so it cannot declare " + String.join(", ", stated));
            }
        } else if (options.list) {
            throw invalidOverride(shapeName, options.label, "a property that is not a list cannot become one");
        }
    }

    private static List<String> listConflicts(PropertyDefinition.Builder options) {
        List<String> stated = new ArrayList<>();
        if (options.valueShape != null) {
            stated.add("a value shape");
        }
        if (options.valueClass != null) {
            stated.add("valueClass");
        }
        if (options.datatype != null) {
            stated.add("datatype");
        }
        if (options.nodeKindGiven) {
            stated.add("nodeKind");
        }
        if (options.contains) {
            stated.add("contains");
        }
        if (options.maxCount != null) {
            stated.add("maxCount");
        }
        return stated;
    }

    private static void inherit(PropertyDefinition.Builder property, PropertyDefinition inherited) {
        if (inherited.list()) {
            if (!property.list) {
                property.list = true;
                property.listMemberKind = property.nodeKind;
            }
            if (property.listMemberKind == null && property.nodeKind == null) {
                property.listMemberKind = inherited.listMemberKind();
            }
            return;
        }
        PropertyDefinition.Builder from = inherited.copy();
        if (property.minCount == null) {
            property.minCount = from.minCount;
        }
        if (property.maxCount == null) {
            property.maxCount = from.maxCount;
        }
        if (property.nodeKind == null) {
            property.nodeKind = from.nodeKind;
        }
        if (property.datatype == null && property.valueClass == null && property.valueShape == null) {
            property.datatype = from.datatype;
        }
        if (property.valueClass == null && property.datatype == null) {
            property.valueClass = from.valueClass;
        }
        if (property.valueShape == null && property.datatype == null) {
            property.valueShape = from.valueShape;
        }
        property.contains |= from.contains;
        if (property.deactivated == null) {
            property.deactivated = from.deactivated;
        }
    }

    /** An override may only narrow: whatever is valid for the shape must be valid for the one it extends. */
    private static void checkNarrows(
            String shapeName,
            PropertyDefinition.Builder property,
            PropertyDefinition inherited,
            ShapeDefinition parent) {
        refuse(shapeName, property.label, widening(property, inherited, parent));
    }

    private static void refuse(String shapeName, String label, String problem) {
        if (problem != null) {
            throw invalidOverride(shapeName, label, problem);
        }
    }

    /** Warns of what would be refused in a shape from code. A shape that is given as data is used all the same. */
    static void warnOfWidening(ShapeDefinition shape) {
        for (PropertyDefinition property : shape.properties()) {
            PropertyDefinition inherited =
                    shape.parent() == null ? null : shape.parent().findProperty(property.label());
            String problem = inherited == null
                    ? takenPath(property.copy(), shape.parent())
                    : widening(property.copy(), inherited, shape.parent());
            if (problem == null && inherited != null) {
                problem = otherValues(property, inherited);
            }
            if (problem != null && WARNED.add(shape.id() + " " + property.label() + " " + problem)) {
                LOG.log(
                        Level.WARNING,
                        "The override " + shape.name() + "." + property.label() + " does not narrow what it inherits: "
                                + problem + ". The shape is only data, so it is used all the same. Correct it where it "
                                + "is stored.");
            }
        }
    }

    /** What an override allows that the inherited property does not, or {@code null}. */
    private static String widening(
            PropertyDefinition.Builder property, PropertyDefinition inherited, ShapeDefinition parent) {
        if (inherited.minCount() != null && property.minCount != null && property.minCount < inherited.minCount()) {
            return "minCount cannot be lowered (" + inherited.minCount() + " -> " + property.minCount + ")";
        } else if (inherited.maxCount() != null
                && property.maxCount != null
                && property.maxCount > inherited.maxCount()) {
            return "maxCount cannot be increased (" + inherited.maxCount() + " -> " + property.maxCount + ")";
        }
        String impossible = impossibleCount(property, parent);
        if (impossible != null) {
            return impossible;
        } else if (inherited.nodeKind() != null
                && property.nodeKind != null
                && !inherited.nodeKind().parts().containsAll(property.nodeKind.parts())) {
            return "nodeKind cannot be widened (" + inherited.nodeKind() + " -> " + property.nodeKind + ")";
        } else if (inherited.datatype() != null
                && property.datatype != null
                && !inherited.datatype().equals(property.datatype)) {
            return "the datatype cannot change (" + inherited.datatype() + " -> " + property.datatype + ")";
        } else if (inherited.contains() && !property.contains) {
            return "the inherited property owns its values, which cannot be dropped";
        } else if (inherited.list() != property.list) {
            return inherited.list() ? "a list stays a list" : "a property that is not a list cannot become one";
        } else if (inherited.listMemberKind() != null && inherited.listMemberKind() != property.listMemberKind) {
            return "the members of the list cannot change kind (" + inherited.listMemberKind() + " -> "
                    + (property.listMemberKind == null ? "any" : property.listMemberKind) + ")";
        } else if (Boolean.TRUE.equals(property.deactivated) && !inherited.deactivated()) {
            return "an active inherited property cannot be deactivated";
        } else if (!ShapeDefinition.samePath(property.path, inherited.path())) {
            return "the path cannot change (" + inherited.path() + " -> " + property.path + ")";
        }
        return null;
    }

    /**
     * Why no node can have as many values as the property and the shapes above say together, or {@code null}. It looks at
     * each of them, and names the one furthest up, as those below it may only have inherited the number.
     */
    private static String impossibleCount(PropertyDefinition.Builder property, ShapeDefinition parent) {
        String problem = null;
        for (ShapeDefinition above = parent; above != null; above = above.parent()) {
            for (PropertyDefinition own : above.properties()) {
                if (!own.label().equals(property.label) || own.deactivated()) {
                    continue;
                }
                String name = above.name();
                if (property.maxCount != null && own.minCount() != null && own.minCount() > property.maxCount) {
                    problem =
                            "maxCount " + property.maxCount + " is below the minCount " + own.minCount() + " of " + name
                                    + ", which requires the property. "
                                    + (property.maxCount == 0 ? "Make it optional" : "Lower it")
                                    + " in " + name + ", or do not extend " + name;
                } else if (property.minCount != null && own.maxCount() != null && own.maxCount() < property.minCount) {
                    problem =
                            "minCount " + property.minCount + " is above the maxCount " + own.maxCount() + " of " + name
                                    + ", which "
                                    + (own.maxCount() == 0
                                            ? "disallows the property. Allow it"
                                            : "allows no more. Raise its maxCount")
                                    + " in " + name + ", or do not extend " + name;
                }
            }
        }
        return problem;
    }

    /** Why a relation leads to other nodes than the inherited one, or {@code null}. */
    static String otherValues(PropertyDefinition property, PropertyDefinition inherited) {
        ShapeDefinition wanted = inherited.valueShape();
        ShapeDefinition stated = property.valueShape();
        return wanted == null || stated == null || stated.isOrExtends(wanted)
                ? null
                : "value shape " + stated.id() + " is not " + wanted.id() + " or a shape that extends it";
    }

    /** Why the path of a new property is not free, or {@code null}. */
    private static String takenPath(PropertyDefinition.Builder property, ShapeDefinition parent) {
        for (ShapeDefinition shape = parent; shape != null; shape = shape.parent()) {
            for (PropertyDefinition other : shape.properties()) {
                if (ShapeDefinition.samePath(property.path, other.path())) {
                    return "the path " + property.path + " is already that of the inherited property '" + other.label()
                            + "'; declare it again under that label";
                }
            }
        }
        return null;
    }
}
