package cm.linked.processor;

import cm.linked.Iri;
import cm.linked.Ref;
import cm.linked.ontology.Rdf;
import cm.linked.ontology.Xsd;
import cm.linked.processor.PropertyModel.Option;
import cm.linked.processor.ValueType.Kind;
import cm.linked.processor.ValueType.Many;
import cm.linked.shape.NodeKind;
import cm.linked.shape.PropertyDefinition;
import cm.linked.shape.PropertyDefinition.Builder;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.function.BiConsumer;
import java.util.function.Consumer;
import javax.lang.model.element.Element;
import javax.lang.model.element.TypeElement;

/** Turns the return type and the annotation of a property into the options to define it with. */
final class PropertyOptions {

    private static final Set<String> NO_STRINGS =
            Set.of(Xsd.boolean_, Xsd.integer, Xsd.long_, Xsd.decimal, Xsd.float_, Xsd.double_, Xsd.date, Xsd.dateTime);
    private static final Set<String> NO_NUMBERS = Set.of(Xsd.string, Xsd.boolean_, Xsd.date, Xsd.dateTime, Xsd.time);

    private final Element method;
    private final ValueType type;
    private final PropertyDefinition inherited;
    private final ShapeReader shapes;
    private final List<Option> options = new ArrayList<>();

    /** Reads the options of a method, which may redeclare an inherited property. */
    PropertyOptions(Element method, ValueType type, PropertyDefinition inherited, ShapeReader shapes) {
        this.method = method;
        this.type = type;
        this.inherited = inherited;
        this.shapes = shapes;
    }

    List<Option> read(Annotations.Values given) throws DeclarationException {
        checkPlausible(given);
        try {
            text("path", given, Builder::path);
            fromType();
            fromAnnotation(given);
        } catch (IllegalArgumentException e) {
            throw new DeclarationException(method, e.getMessage());
        }
        return List.copyOf(options);
    }

    private void checkPlausible(Annotations.Values given) throws DeclarationException {
        Integer maxCount = given.count("maxCount");
        if (maxCount != null && type.many() == Many.SET && maxCount == 1) {
            throw new DeclarationException(method, "With maxCount = 1 there is one value: declare it without the Set.");
        } else if (maxCount != null && type.many() == Many.ONE && maxCount > 1) {
            throw new DeclarationException(
                    method, "With maxCount = " + maxCount + " there are more values: declare a Set.");
        } else if (maxCount != null && maxCount == 0) {
            throw new DeclarationException(method, "To allow no values, declare the inherited method @Disallowed.");
        }
        if (given.flag("required") && given.count("minCount") != null) {
            throw new DeclarationException(method, "required is short for minCount = 1; give one of them.");
        }
        if (inherited != null && inherited.contains() && given.denies("contains")) {
            throw new DeclarationException(method, "The inherited property owns its values, so this one does too.");
        }
        String datatype = given.text("datatype");
        if (datatype != null) {
            checkIri(method, "datatype", datatype);
            checkDatatype(datatype);
        } else if (type.kind() == Kind.TYPED && type.many() != Many.LIST && inherited == null) {
            throw new DeclarationException(
                    method, "Say what the datatype of these values is: datatype = \"https://…\".");
        }
        if (type.kind() == Kind.TYPED) {
            for (String option : List.of("in", "hasValue", "defaultValue")) {
                if (given.given().containsKey(option)) {
                    throw new DeclarationException(
                            method,
                            option + " takes strings, numbers, booleans, dates and nodes, and no such literal.");
                }
            }
        }
        for (String iri :
                List.of("valueClass", "equals", "disjoint", "lessThan", "lessThanOrEquals", "sortBy", "group")) {
            if (given.text(iri) != null) {
                checkIri(method, iri, given.text(iri));
            }
        }
    }

    private void checkDatatype(String datatype) throws DeclarationException {
        boolean fits =
                switch (type.kind()) {
                    case STRING -> !NO_STRINGS.contains(datatype);
                    case NUMBER -> !NO_NUMBERS.contains(datatype);
                    case BOOLEAN -> datatype.equals(Xsd.boolean_);
                    case DATE -> datatype.equals(Xsd.date) || datatype.equals(Xsd.dateTime);
                    case TYPED -> !datatype.startsWith(Xsd.NAMESPACE) && !datatype.startsWith(Rdf.NAMESPACE);
                    case NODE -> false;
                    case ANY, LITERAL -> true;
                };
        if (!fits) {
            throw new DeclarationException(
                    method,
                    type.kind() == Kind.NODE
                            ? "A relation leads to nodes, which have no datatype."
                            : "Values of datatype " + datatype + " are not of the declared type.");
        }
    }

    static void checkIri(Element element, String option, String iri) throws DeclarationException {
        if (!Iri.isAbsolute(iri) || !Iri.looksFull(iri)) {
            throw new DeclarationException(element, option + " takes a full IRI; got \"" + iri + "\".");
        }
    }

    private void fromType() {
        if (type.shape() != null) {
            TypeElement shape = type.shape();
            add(
                    "valueShape(() -> " + Source.modelName(shape) + ".SHAPE.definition())",
                    b -> b.valueShape(() -> shapes.definitionOf(shape)));
        }
        switch (type.many()) {
            case ONE -> add("single()", Builder::single);
            case LIST -> add("list()", Builder::list);
            case SET -> {}
        }
        if (type.datatype() != null && type.many() != Many.LIST) {
            add("inferredDatatype(" + Source.string(type.datatype()) + ")", b -> b.inferredDatatype(type.datatype()));
        }
    }

    private void fromAnnotation(Annotations.Values given) throws DeclarationException {
        text("datatype", given, Builder::datatype);
        if (type.kind() == Kind.STRING && type.many() != Many.LIST && given.text("datatype") == null) {
            add("text()", Builder::text);
        }
        List<String> kinds = given.texts("nodeKind");
        if (!kinds.isEmpty()) {
            add(
                    "nodeKind("
                            + String.join(
                                    ", ",
                                    kinds.stream()
                                            .map(kind -> "NodeKind." + kind)
                                            .toList()) + ")",
                    b -> b.nodeKind(kinds.stream().map(NodeKind::valueOf).toArray(NodeKind[]::new)));
        }
        if (given.flag("required")) {
            add("minCount(1)", b -> b.minCount(1));
        } else if (inherited != null && given.denies("required")) {
            add("minCount(0)", b -> b.minCount(0));
        }
        count("minCount", given, Builder::minCount);
        count("maxCount", given, Builder::maxCount);
        text("valueClass", given, Builder::valueClass);
        flag("contains", given, Builder::contains);
        String pattern = (String) given.given().get("pattern");
        String flags = given.text("patternFlags") == null ? "" : given.text("patternFlags");
        if (pattern != null) {
            add(
                    "pattern(" + Source.string(pattern) + ", " + Source.string(flags) + ")",
                    b -> b.pattern(pattern, flags));
        }
        List<String> languages = given.texts("languageIn");
        if (given.given().containsKey("languageIn")) {
            add(
                    "languageIn("
                            + String.join(
                                    ", ", languages.stream().map(Source::string).toList()) + ")",
                    b -> b.languageIn(languages.toArray(String[]::new)));
        }
        stated("uniqueLang", given, Builder::uniqueLang);
        count("minLength", given, Builder::minLength);
        count("maxLength", given, Builder::maxLength);
        for (Limit limit : List.of(
                new Limit("minInclusive", Builder::minInclusive),
                new Limit("maxInclusive", Builder::maxInclusive),
                new Limit("minExclusive", Builder::minExclusive),
                new Limit("maxExclusive", Builder::maxExclusive))) {
            number(limit.name, given, limit.set);
        }
        List<String> in = given.texts("in");
        if (given.given().containsKey("in")) {
            List<Object> values = new ArrayList<>();
            for (String value : in) {
                values.add(value("in", value));
            }
            add(
                    "in("
                            + String.join(
                                    ", ",
                                    values.stream().map(PropertyOptions::code).toList()) + ")",
                    b -> b.in(values.toArray()));
        }
        value("hasValue", given, Builder::hasValue);
        value("defaultValue", given, Builder::defaultValue);
        text("equals", "equalTo", given, Builder::equalTo);
        text("disjoint", given, Builder::disjoint);
        text("lessThan", given, Builder::lessThan);
        text("lessThanOrEquals", given, Builder::lessThanOrEquals);
        text("sortBy", given, Builder::sortBy);
        text("name", given, Builder::name);
        text("description", given, Builder::description);
        number("order", given, Builder::order);
        text("group", given, Builder::group);
        number("displayRank", given, Builder::displayRank);
        stated("displayHidden", given, Builder::displayHidden);
        stated("deactivated", given, Builder::deactivated);
    }

    private record Limit(String name, BiConsumer<Builder, Double> set) {}

    /** Reads a value that an annotation can only hold as a string. */
    private Object value(String option, String text) throws DeclarationException {
        switch (type.kind()) {
            case NODE:
                checkIri(method, option, text);
                return Ref.of(text);
            case NUMBER:
                try {
                    return Double.valueOf(text);
                } catch (NumberFormatException e) {
                    throw new DeclarationException(method, option + " of a number: \"" + text + "\" is none.");
                }
            case BOOLEAN:
                if (!text.equals("true") && !text.equals("false")) {
                    throw new DeclarationException(method, option + " of a boolean is \"true\" or \"false\".");
                }
                return Boolean.valueOf(text);
            case DATE:
                return date(option, text);
            default:
                return text;
        }
    }

    private Object date(String option, String text) throws DeclarationException {
        try {
            if (type.javaType().equals("java.time.LocalDate")) {
                return LocalDate.parse(text);
            }
            return OffsetDateTime.parse(text).toInstant();
        } catch (DateTimeParseException e) {
            throw new DeclarationException(
                    method,
                    option
                            + " of a date is written as 2024-02-29, or with a time and offset as 2024-02-29T10:00:00Z; got \""
                            + text + "\".");
        }
    }

    private static String code(Object value) {
        if (value instanceof Ref ref) {
            return "Ref.of(" + Source.string(ref.id()) + ")";
        }
        if (value instanceof LocalDate date) {
            return "LocalDate.parse(" + Source.string(date.toString()) + ")";
        } else if (value instanceof Instant instant) {
            return "Instant.parse(" + Source.string(instant.toString()) + ")";
        }
        return value instanceof String text ? Source.string(text) : value.toString();
    }

    private void value(String name, Annotations.Values given, BiConsumer<Builder, Object> set)
            throws DeclarationException {
        // An empty text is a value too, when it is given.
        if (given.given().get(name) instanceof String text) {
            Object value = value(name, text);
            add(name + "(" + code(value) + ")", b -> set.accept(b, value));
        }
    }

    private void text(String name, Annotations.Values given, BiConsumer<Builder, String> set) {
        text(name, name, given, set);
    }

    private void text(String name, String setter, Annotations.Values given, BiConsumer<Builder, String> set) {
        String value = given.text(name);
        if (value != null) {
            add(setter + "(" + Source.string(value) + ")", b -> set.accept(b, value));
        }
    }

    private void count(String name, Annotations.Values given, BiConsumer<Builder, Integer> set)
            throws DeclarationException {
        Integer value = given.count(name);
        if (value != null) {
            if (value < 0) {
                throw new DeclarationException(method, name + " cannot be negative.");
            }
            add(name + "(" + value + ")", b -> set.accept(b, value));
        }
    }

    private void number(String name, Annotations.Values given, BiConsumer<Builder, Double> set)
            throws DeclarationException {
        Double value = given.number(name);
        if (value != null) {
            if (!Double.isFinite(value)) {
                throw new DeclarationException(method, name + " must be a finite number.");
            }
            add(name + "(" + value + ")", b -> set.accept(b, value));
        }
    }

    /** A flag that is kept when it is given as false, too. */
    private void stated(String name, Annotations.Values given, BiConsumer<Builder, Boolean> set) {
        if (given.flag(name) || given.denies(name)) {
            add(name + "(" + given.flag(name) + ")", b -> set.accept(b, given.flag(name)));
        }
    }

    private void flag(String name, Annotations.Values given, Consumer<Builder> set) {
        if (given.flag(name)) {
            add(name + "()", set);
        }
    }

    private void add(String code, Consumer<Builder> set) {
        options.add(new Option(code, set));
    }
}
