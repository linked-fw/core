package cm.linked.shape;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;

/**
 * Turns the options of a property into its metadata: fills in what an inherited property already says, and refuses what
 * cannot work.
 */
final class PropertyRules {

    private static final Set<String> RESERVED = Set.of("and", "or", "not");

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
            checkNarrows(shapeName, property, inherited);
        } else {
            checkPathIsNew(shapeName, property, parent);
        }
        return property;
    }

    static PropertyDefinition.Builder disallowed(String label, String shapeName, ShapeDefinition parent) {
        PropertyDefinition inherited = parent == null ? null : parent.findProperty(label);
        if (inherited == null) {
            throw new ShapeException(
                    label, "Cannot disallow '" + label + "' on " + shapeName + ": it inherits no such property.");
        }
        if (inherited.minCount() != null && inherited.minCount() > 0) {
            throw invalidOverride(shapeName, label, "a required property cannot be disallowed");
        }
        return inherited.copy().maxCount(0);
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
            String shapeName, PropertyDefinition.Builder property, PropertyDefinition inherited) {
        String problem = null;
        if (inherited.minCount() != null && property.minCount != null && property.minCount < inherited.minCount()) {
            problem = "minCount cannot be lowered (" + inherited.minCount() + " -> " + property.minCount + ")";
        } else if (inherited.maxCount() != null
                && property.maxCount != null
                && property.maxCount > inherited.maxCount()) {
            problem = "maxCount cannot be increased (" + inherited.maxCount() + " -> " + property.maxCount + ")";
        } else if (inherited.nodeKind() != null
                && property.nodeKind != null
                && !inherited.nodeKind().parts().containsAll(property.nodeKind.parts())) {
            problem = "nodeKind cannot be widened (" + inherited.nodeKind() + " -> " + property.nodeKind + ")";
        } else if (inherited.datatype() != null
                && property.datatype != null
                && !inherited.datatype().equals(property.datatype)) {
            problem = "the datatype cannot change (" + inherited.datatype() + " -> " + property.datatype + ")";
        } else if (inherited.listMemberKind() != null && inherited.listMemberKind() != property.listMemberKind) {
            problem = "the members of the list cannot change kind (" + inherited.listMemberKind() + " -> "
                    + (property.listMemberKind == null ? "any" : property.listMemberKind) + ")";
        } else if (Boolean.TRUE.equals(property.deactivated) && !inherited.deactivated()) {
            problem = "an active inherited property cannot be deactivated";
        } else if (!ShapeDefinition.samePath(property.path, inherited.path())) {
            problem = "the path cannot change (" + inherited.path() + " -> " + property.path + ")";
        }
        if (problem != null) {
            throw invalidOverride(shapeName, property.label, problem);
        }
    }

    private static void checkPathIsNew(String shapeName, PropertyDefinition.Builder property, ShapeDefinition parent) {
        for (ShapeDefinition shape = parent; shape != null; shape = shape.parent()) {
            for (PropertyDefinition other : shape.properties()) {
                if (ShapeDefinition.samePath(property.path, other.path())) {
                    throw invalidOverride(
                            shapeName,
                            property.label,
                            "the path " + property.path + " is already that of the inherited property '" + other.label()
                                    + "'; declare it again under that label");
                }
            }
        }
    }
}
