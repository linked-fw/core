package cm.linked.query;

import cm.linked.Ref;
import cm.linked.TypedLiteral;
import cm.linked.ontology.Xsd;
import cm.linked.query.InvalidDataException.Problem;
import cm.linked.shape.NodeKind;
import cm.linked.shape.PropertyDefinition;
import cm.linked.shape.ShapeDefinition;
import cm.linked.wire.Json;
import java.time.temporal.Temporal;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/** Checks a description of a node against its shape, before it is written. */
final class DataRules {

    private static final Pattern TIME =
            Pattern.compile("([01]\\d|2[0-3]):[0-5]\\d:[0-5]\\d(\\.\\d{1,3})?" + "(Z|[+-]([01]\\d|2[0-3]):[0-5]\\d)?");

    private final boolean complete;
    private final List<Problem> problems = new ArrayList<>();

    private DataRules(boolean complete) {
        this.complete = complete;
    }

    /**
     * Checks a description and all it holds.
     *
     * @param complete whether required properties must be there, as in a new node
     * @throws InvalidDataException when something is wrong
     */
    static void check(NodeData<?> data, boolean complete) {
        DataRules rules = new DataRules(complete);
        rules.checkNode(data.state(), Place.ROOT);
        if (!rules.problems.isEmpty()) {
            throw new InvalidDataException(rules.problems);
        }
    }

    /** Where a property stands in what is described, for the messages. */
    private record Place(Place outer, String label) {

        static final Place ROOT = new Place(null, null);

        Place at(String property) {
            return new Place(this, property);
        }

        String text() {
            Deque<String> labels = new ArrayDeque<>();
            for (Place place = this; place.outer != null; place = place.outer) {
                labels.push(place.label);
            }
            return String.join(".", labels);
        }
    }

    /** Checks a node. The last value is checked in the same loop: a list spelled out cell by cell can be long. */
    private void checkNode(NodeData.State first, Place place) {
        NodeData.State node = first;
        Place outer = place;
        while (node != null) {
            NodeData.State current = node;
            node = null;
            if (complete) {
                checkComplete(current, outer);
            }
            int left = current.values.size();
            for (Map.Entry<String, Object> entry : current.values.entrySet()) {
                PropertyDefinition property = current.shape.property(entry.getKey());
                Place at = outer.at(entry.getKey());
                left--;
                if (left == 0 && entry.getValue() instanceof NodeData<?> nested && !property.list()) {
                    if (!property.deactivated()) {
                        checkCount(property, 1, at);
                        checkKind(property, nested, at);
                    }
                    if (fits(property, nested.state(), at)) {
                        node = nested.state();
                        outer = at;
                    }
                } else {
                    checkValue(property, entry.getValue(), at);
                }
            }
        }
    }

    private void checkComplete(NodeData.State node, Place place) {
        for (String label : node.shape.labels()) {
            PropertyDefinition property = node.shape.property(label);
            if (required(property) && !property.deactivated() && !node.values.containsKey(label)) {
                report(
                        place.at(label),
                        "'" + label + "' needs a value: " + node.shape.name() + " requires at least "
                                + property.minCount() + ".");
            }
        }
    }

    /** Whether a described node has a shape that the property takes. */
    private boolean fits(PropertyDefinition property, NodeData.State node, Place at) {
        ShapeDefinition expected = property.valueShape();
        if (expected == null || node.shape.isOrExtends(expected)) {
            return true;
        }
        report(
                at,
                "'" + property.label() + "' takes nodes of " + expected.name() + "; " + node.shape.name()
                        + " does not extend it.");
        return false;
    }

    private void checkValue(PropertyDefinition property, Object value, Place at) {
        if (value instanceof Expression expression && expression.route != null) {
            report(
                    at,
                    "'" + property.label() + "' cannot be set to a path. Set it to something computed from the path, "
                            + "such as old.count.plus(1).");
        } else if (property.deactivated() || deferred(value)) {
            // How many values it gives is not known, but none fits a property that takes none.
            if (value != NodeData.Unset.INSTANCE
                    && !property.deactivated()
                    && Integer.valueOf(0).equals(property.maxCount())) {
                checkCount(property, 1, at);
            }
            checkNested(property, List.of(), at);
        } else if (value == null) {
            if (required(property)) {
                report(
                        at,
                        "'" + property.label() + "' is required and cannot be cleared. If you must, use forceUnset(\""
                                + property.label() + "\").");
            }
        } else if (property.list()) {
            checkList(property, value, at);
        } else if (value instanceof NodeData.Change change) {
            checkEach(property, change.added() == null ? List.of() : change.added(), at);
        } else {
            List<?> values = value instanceof NodeData.Many many ? many.values() : List.of(value);
            checkCount(property, values.size(), at);
            checkEach(property, values, at);
        }
    }

    private static boolean required(PropertyDefinition property) {
        return property.minCount() != null && property.minCount() > 0;
    }

    /** Whether a value is only known where the query runs. */
    private static boolean deferred(Object value) {
        return value == NodeData.Unset.INSTANCE || value instanceof Expression || value instanceof Context;
    }

    private void checkCount(PropertyDefinition property, int count, Place at) {
        if (property.maxCount() != null && count > property.maxCount()) {
            report(
                    at,
                    "'" + property.label() + "' takes at most " + property.maxCount() + " value(s); got " + count
                            + ".");
        }
        if (required(property) && count < property.minCount()) {
            report(
                    at,
                    "'" + property.label() + "' needs at least " + property.minCount() + " value(s); got " + count
                            + ".");
        }
    }

    private void checkList(PropertyDefinition property, Object value, Place at) {
        if (!(value instanceof NodeData.Many many)) {
            report(at, "'" + property.label() + "' is a list: set all its members at once, in order.");
            return;
        }
        for (Object member : many.values()) {
            boolean node = member instanceof Ref;
            boolean literal = !(member instanceof NodeValue) && !(member instanceof Selection);
            if (property.listMemberKind() == NodeKind.LITERAL && !literal
                    || property.listMemberKind() == NodeKind.IRI && !node
                    || !literal && !node) {
                String expected = property.listMemberKind() == NodeKind.LITERAL
                        ? "literals"
                        : property.listMemberKind() == NodeKind.IRI ? "references to nodes" : "literals and references";
                report(at, "The list '" + property.label() + "' takes " + expected + "; got " + describe(member) + ".");
            }
        }
    }

    private void checkEach(PropertyDefinition property, List<?> values, Place at) {
        for (Object value : values) {
            if (value instanceof Expression expression && expression.route != null) {
                checkValue(property, value, at);
            } else if (!deferred(value)) {
                checkKind(property, value, at);
            }
        }
        checkNested(property, values, at);
    }

    private void checkNested(PropertyDefinition property, List<?> values, Place at) {
        for (Object value : values) {
            if (value instanceof NodeData<?> nested) {
                if (fits(property, nested.state(), at)) {
                    checkNode(nested.state(), at);
                }
            }
        }
    }

    private void checkKind(PropertyDefinition property, Object value, Place at) {
        String label = "'" + property.label() + "' ";
        boolean node = value instanceof NodeValue;
        if (expectsLiteral(property) && node) {
            report(at, label + "is a literal; got a node.");
        } else if (expectsNode(property) && !node) {
            report(
                    at,
                    label + "is a relation; got " + describe(value) + ". Give it a reference to a node or a "
                            + "description of one.");
        } else if (!(value instanceof Ref) && property.datatype() != null && !fitsDatatype(property, value)) {
            report(at, label + "takes " + expected(property.datatype()) + "; got " + describe(value) + ".");
        } else if (property.isText() && !(value instanceof String) && !(value instanceof TypedLiteral)) {
            report(at, label + "takes a string; got " + describe(value) + ".");
        } else {
            checkLimits(property, value, label, at);
        }
        checkAllowed(property, value, label, at);
    }

    private static boolean expectsLiteral(PropertyDefinition property) {
        if (property.nodeKind() != null) {
            return property.nodeKind() == NodeKind.LITERAL;
        }
        return property.datatype() != null && property.valueShape() == null && property.valueClass() == null;
    }

    private static boolean expectsNode(PropertyDefinition property) {
        NodeKind kind = property.nodeKind();
        if (kind != null) {
            return kind == NodeKind.IRI || kind == NodeKind.BLANK_NODE || kind == NodeKind.BLANK_NODE_OR_IRI;
        }
        return property.valueShape() != null || property.valueClass() != null;
    }

    private static boolean fitsDatatype(PropertyDefinition property, Object value) {
        return switch (property.datatype()) {
            case Xsd.string -> value instanceof String;
            case Xsd.boolean_ -> value instanceof Boolean;
            case Xsd.integer, Xsd.long_ -> value instanceof Number number
                    && finite(number)
                    && Math.rint(number.doubleValue()) == number.doubleValue();
            case Xsd.decimal, Xsd.float_, Xsd.double_ -> value instanceof Number number && finite(number);
            case Xsd.date, Xsd.dateTime -> value instanceof Temporal;
            case Xsd.time -> value instanceof String text && TIME.matcher(text).matches();
            default -> true;
        };
    }

    private static boolean finite(Number number) {
        return Double.isFinite(number.doubleValue());
    }

    private static String expected(String datatype) {
        return switch (datatype) {
            case Xsd.string -> "a string";
            case Xsd.boolean_ -> "a boolean";
            case Xsd.integer, Xsd.long_ -> "a whole number";
            case Xsd.date, Xsd.dateTime -> "a date";
            case Xsd.time -> "a time such as \"14:30:00\" or \"14:30:00Z\"";
            default -> "a finite number";
        };
    }

    private void checkLimits(PropertyDefinition property, Object value, String label, Place at) {
        if (value instanceof Number number) {
            double amount = Json.nearest(number);
            String got = "; got " + number + ".";
            if (property.minInclusive() != null && amount < property.minInclusive()) {
                report(at, label + "must be at least " + Json.write(property.minInclusive()) + got);
            }
            if (property.maxInclusive() != null && amount > property.maxInclusive()) {
                report(at, label + "must be at most " + Json.write(property.maxInclusive()) + got);
            }
            if (property.minExclusive() != null && amount <= property.minExclusive()) {
                report(at, label + "must be greater than " + Json.write(property.minExclusive()) + got);
            }
            if (property.maxExclusive() != null && amount >= property.maxExclusive()) {
                report(at, label + "must be less than " + Json.write(property.maxExclusive()) + got);
            }
        } else if (value instanceof String text) {
            if (property.minLength() != null && text.length() < property.minLength()) {
                report(
                        at,
                        label + "must have at least " + property.minLength() + " character(s); got " + text.length()
                                + ".");
            }
            if (property.maxLength() != null && text.length() > property.maxLength()) {
                report(
                        at,
                        label + "must have at most " + property.maxLength() + " character(s); got " + text.length()
                                + ".");
            }
            try {
                if (!property.matchesPattern(text)) {
                    report(at, label + "must match " + property.pattern() + "; got \"" + text + "\".");
                }
            } catch (IllegalArgumentException e) {
                report(at, label + e.getMessage() + ".");
            }
        }
    }

    private void checkAllowed(PropertyDefinition property, Object value, String label, Place at) {
        List<Object> allowed = property.in();
        if (allowed.isEmpty() || allowed.stream().anyMatch(one -> same(one, value))) {
            return;
        }
        String choices = allowed.stream()
                .map(one -> one instanceof Ref ref ? ref.id() : Json.write(one))
                .collect(Collectors.joining(", "));
        report(at, label + "must be one of " + choices + ".");
    }

    private static boolean same(Object one, Object other) {
        if (one instanceof Number number && other instanceof Number given) {
            return Json.nearest(number) == Json.nearest(given);
        }
        return one.equals(other);
    }

    private static String describe(Object value) {
        if (value instanceof NodeValue) {
            return "a node";
        } else if (value instanceof Selection) {
            return "an expression";
        } else if (value instanceof String text) {
            return Json.write(text);
        } else if (value instanceof Number || value instanceof Boolean) {
            return value.toString();
        } else if (value instanceof TypedLiteral literal) {
            return "a literal of the datatype " + literal.datatype();
        }
        return value instanceof Temporal ? "a date" : "a " + value.getClass().getSimpleName();
    }

    private void report(Place at, String message) {
        problems.add(new Problem(at.text(), message));
    }
}
