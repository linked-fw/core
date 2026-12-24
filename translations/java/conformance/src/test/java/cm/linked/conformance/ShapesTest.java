package cm.linked.conformance;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.DynamicTest.dynamicTest;

import cm.linked.Ref;
import cm.linked.fixtures.notes.Article_;
import cm.linked.fixtures.notes.Clash_;
import cm.linked.fixtures.notes.HandBuilt;
import cm.linked.fixtures.people.PathNode_;
import cm.linked.shape.PackageInfo;
import cm.linked.shape.PathExpression;
import cm.linked.shape.PropertyDefinition;
import cm.linked.shape.ShapeDefinition;
import cm.linked.shape.ShapeRegistry;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.JsonNodeFactory;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestFactory;

/** The metadata of the shapes, and how they are found. */
class ShapesTest {

    private static final JsonNode CONTRACT = Contract.read("shapes.json");
    private static final JsonNode LAYER = Contract.read("shapes-layer.json");

    /** The shapes that the global registry does not have. */
    private static final Map<String, ShapeDefinition> APART = Stream.of(
                    PathNode_.SHAPE.definition(), Clash_.SHAPE.definition(), HandBuilt.SPECIMEN)
            .collect(Collectors.toMap(ShapeDefinition::id, shape -> shape));

    @TestFactory
    Stream<DynamicTest> hasTheMetadataOfTheContract() {
        return Stream.concat(
                StreamSupport.stream(CONTRACT.get("shapes").spliterator(), false)
                        .map(shape -> check(shape, id -> Optional.ofNullable(APART.get(id))
                                .or(() -> ShapeRegistry.global().find(id)))),
                StreamSupport.stream(LAYER.get("shapes").spliterator(), false)
                        .map(shape -> check(
                                shape,
                                id -> ShapeRegistry.global().find(id).or(() -> Optional.ofNullable(APART.get(id))))));
    }

    private static DynamicTest check(JsonNode shape, Function<String, Optional<ShapeDefinition>> find) {
        String id = shape.get("id").textValue();
        return dynamicTest(id, () -> {
            ShapeDefinition found = find.apply(id).orElseThrow();
            assertEquals(expected(shape), describe(found));
            assertEquals(texts(shape.get("labels")), found.labels(), "The labels, in the order of selectAll");
        });
    }

    /** The metadata that no annotation sets. */
    @Test
    void hasTheMetadataOfShapesGivenAsData() {
        List<ShapeDefinition> shapes = List.of(HandBuilt.EXTENDED, HandBuilt.SPARSE);
        assertEquals(shapes.size(), LAYER.get("data").size());
        for (int i = 0; i < shapes.size(); i++) {
            JsonNode shape = LAYER.get("data").get(i);
            Map<String, String> expected = expected(shape);
            expected.put("name", expected.remove("label"));
            state(expected, "displayName", shape.get("name"));
            expected.put("package", "@example/Field_Notes");
            if (shapes.get(i) == HandBuilt.SPARSE) {
                expected.put("texts.pattern", "(?:)");
            }
            assertEquals(expected, describe(shapes.get(i)));
        }
    }

    @Test
    void registersEveryShape() {
        TreeSet<String> ids = new TreeSet<>();
        CONTRACT.get("shapes").forEach(shape -> ids.add(shape.get("id").textValue()));
        assertTrue(ShapeRegistry.global().all().stream()
                .map(ShapeDefinition::id)
                .collect(Collectors.toSet())
                .containsAll(ids));
    }

    @Test
    void namesPackages() {
        CONTRACT.get("packages").forEach(one -> {
            String name = one.get("name").textValue();
            PackageInfo info = one.has("baseUri")
                    ? new PackageInfo(name, one.get("baseUri").textValue())
                    : new PackageInfo(name);
            assertEquals(one.get("slug").textValue(), info.slug());
            assertEquals(one.get("iri").textValue(), info.iri());
        });
        CONTRACT.get("slugs")
                .fields()
                .forEachRemaining(
                        slug -> assertEquals(slug.getValue().textValue(), new PackageInfo(slug.getKey()).slug()));
    }

    @Test
    void findsShapesByClass() {
        assertEquals(
                Article_.SHAPE.definition(),
                ShapeRegistry.global()
                        .shapesForClass("https://example.org/field/Article")
                        .get(0));
    }

    /** What the contract says, in the form that {@link #describe} gives. */
    private static Map<String, String> expected(JsonNode shape) {
        Map<String, String> facts = new TreeMap<>();
        for (Map.Entry<String, JsonNode> entry : shape.properties()) {
            switch (entry.getKey()) {
                case "propertyShapes", "labels", "ts", "builtIn" -> {}
                default -> state(facts, entry.getKey(), entry.getValue());
            }
        }
        int position = 0;
        for (JsonNode property : shape.get("propertyShapes")) {
            facts.put("property " + position++, property.get("label").textValue());
            for (Map.Entry<String, JsonNode> entry : property.properties()) {
                String key = property.get("label").textValue() + "." + entry.getKey();
                if (entry.getKey().equals("path")) {
                    facts.put(key, path(entry.getValue()));
                } else {
                    state(facts, key, entry.getValue());
                }
            }
        }
        return facts;
    }

    /**
     * Notes a fact. That a flag is off, or that a text or list is empty, reads like not saying it; the difference shows
     * in the hash of the shape, and the tests of that hold it.
     */
    private static void state(Map<String, String> facts, String key, JsonNode value) {
        if (!isNothing(key, text(value))) {
            facts.put(key, text(value));
        }
    }

    private static boolean isNothing(String key, String value) {
        boolean isValue = key.matches(".*\\.(defaultValue|hasValueConstraint)");
        return !isValue && List.of("", "false", "[]").contains(value);
    }

    private static Map<String, String> describe(ShapeDefinition shape) {
        Map<String, String> facts = new TreeMap<>();
        put(facts, "name", shape.name());
        put(facts, "id", shape.id());
        put(facts, "package", shape.packageInfo().name());
        put(facts, "description", shape.description());
        put(facts, "targetClass", iri(shape.targetClass()));
        put(facts, "extends", isRoot(shape.parent()) ? null : iri(shape.parent().id()));
        put(facts, "sharedTargetClass", flag(shape.sharedTargetClass()));
        put(facts, "dependent", flag(shape.dependent()));
        put(facts, "closed", flag(shape.closed()));
        put(facts, "displayName", shape.displayName());
        put(facts, "targetSubjectsOf", iris(shape.targetSubjectsOf()));
        put(facts, "deactivated", flag(shape.deactivated()));
        put(facts, "message", shape.message().isEmpty() ? null : shape.message());
        put(facts, "severity", iri(shape.severity()));
        put(facts, "andShapes", iris(shape.andShapes()));
        put(facts, "xoneShapes", iris(shape.xoneShapes()));
        put(facts, "notShape", iri(shape.notShape()));
        put(facts, "ignoredProperties", iris(shape.ignoredProperties()));
        int position = 0;
        for (PropertyDefinition property : shape.properties()) {
            put(facts, "property " + position++, property.label());
            describe(property).forEach((key, value) -> put(facts, property.label() + "." + key, value));
        }
        return facts;
    }

    /** Core does not say that a shape extends the root. */
    private static boolean isRoot(ShapeDefinition parent) {
        return parent == null || parent.parent() == null;
    }

    private static Map<String, Object> describe(PropertyDefinition property) {
        Map<String, Object> facts = new TreeMap<>();
        add(facts, "id", property.id());
        add(facts, "label", property.label());
        add(facts, "path", path(property.path()));
        add(facts, "minCount", property.minCount());
        add(facts, "maxCount", property.maxCount());
        add(facts, "datatype", iri(property.datatype()));
        add(
                facts,
                "nodeKind",
                property.nodeKind() == null ? null : iri(property.nodeKind().iri()));
        add(
                facts,
                "valueShape",
                property.valueShape() == null ? null : iri(property.valueShape().id()));
        add(facts, "class", iri(property.valueClass()));
        add(facts, "contains", flag(property.contains()));
        add(facts, "list", flag(property.list()));
        add(
                facts,
                "listMemberKind",
                property.listMemberKind() == null
                        ? null
                        : iri(property.listMemberKind().iri()));
        add(facts, "in", property.in().isEmpty() ? null : property.in());
        add(facts, "defaultValue", property.defaultValue());
        add(facts, "hasValueConstraint", property.hasValue());
        add(facts, "equalsConstraint", iri(property.equalTo()));
        add(facts, "disjoint", iri(property.disjoint()));
        add(facts, "lessThan", iri(property.lessThan()));
        add(facts, "lessThanOrEquals", iri(property.lessThanOrEquals()));
        add(facts, "pattern", property.pattern());
        add(facts, "patternFlags", property.patternFlags());
        add(facts, "minLength", property.minLength());
        add(facts, "maxLength", property.maxLength());
        add(facts, "minInclusive", property.minInclusive());
        add(facts, "maxInclusive", property.maxInclusive());
        add(facts, "minExclusive", property.minExclusive());
        add(facts, "maxExclusive", property.maxExclusive());
        add(facts, "uniqueLang", flag(property.uniqueLang()));
        add(facts, "sortBy", iri(property.sortBy()));
        add(facts, "name", property.name());
        add(facts, "description", property.description());
        add(facts, "order", property.order());
        add(facts, "group", iri(property.group()));
        add(facts, "displayRank", property.displayRank());
        add(facts, "displayHidden", flag(property.displayHidden()));
        add(facts, "deactivated", flag(property.deactivated()));
        add(facts, "languageIn", property.languageIn());
        add(facts, "flags", property.flags());
        add(facts, "message", property.message().isEmpty() ? null : property.message());
        add(facts, "severity", iri(property.severity()));
        add(facts, "qualifiedMinCount", property.qualifiedMinCount());
        add(facts, "properties", iris(property.valueProperties()));
        return facts;
    }

    private static void add(Map<String, Object> facts, String key, Object value) {
        if (value != null) {
            facts.put(key, value);
        }
    }

    private static void put(Map<String, String> facts, String key, Object value) {
        if (value != null && !isNothing(key, text(value))) {
            facts.put(key, text(value));
        }
    }

    private static Ref iri(String iri) {
        return iri == null ? null : Ref.of(iri);
    }

    private static List<Ref> iris(List<String> iris) {
        return iris.isEmpty() ? null : iris.stream().map(Ref::of).toList();
    }

    private static Boolean flag(boolean value) {
        return value ? Boolean.TRUE : null;
    }

    /** One spelling for a value of the library and for that of the contract. */
    private static String text(Object value) {
        if (value instanceof Ref ref) {
            return "<" + ref.id() + ">";
        } else if (value instanceof Number number) {
            return JsonNodeFactory.instance.numberNode(number.doubleValue()).toString();
        } else if (value instanceof LocalDate date) {
            return date + "T00:00:00.000Z";
        } else if (value instanceof List<?> items) {
            return items.stream().map(ShapesTest::text).toList().toString();
        } else if (value instanceof JsonNode node) {
            return node.has("@date")
                    ? node.get("@date").textValue()
                    : node.isObject()
                            ? "<" + node.get("id").textValue() + ">"
                            : node.isArray()
                                    ? StreamSupport.stream(node.spliterator(), false)
                                            .map(ShapesTest::text)
                                            .toList()
                                            .toString()
                                    : node.isNumber() ? text(node.numberValue()) : text(plain(node));
        }
        return value.toString();
    }

    private static Object plain(JsonNode node) {
        return node.isBoolean() ? node.booleanValue() : node.textValue();
    }

    private static List<String> texts(JsonNode items) {
        return StreamSupport.stream(items.spliterator(), false)
                .map(JsonNode::textValue)
                .toList();
    }

    /** A path as the library holds it, with an operator for each kind. */
    private static String path(PathExpression path) {
        if (path instanceof PathExpression.Step step) {
            return step.iri();
        } else if (path instanceof PathExpression.Sequence sequence) {
            return "seq" + sequence.steps().stream().map(ShapesTest::path).toList();
        } else if (path instanceof PathExpression.Alternative alternative) {
            return "alt" + alternative.branches().stream().map(ShapesTest::path).toList();
        } else if (path instanceof PathExpression.Negated negated) {
            return "negatedPropertySet"
                    + negated.steps().stream().map(ShapesTest::path).toList();
        } else if (path instanceof PathExpression.Inverse inverse) {
            return "inv[" + path(inverse.path()) + "]";
        } else if (path instanceof PathExpression.ZeroOrMore more) {
            return "zeroOrMore[" + path(more.path()) + "]";
        } else if (path instanceof PathExpression.OneOrMore more) {
            return "oneOrMore[" + path(more.path()) + "]";
        }
        return "zeroOrOne[" + path(((PathExpression.ZeroOrOne) path).path()) + "]";
    }

    /** The same for the contract, where a step is a string or an object with an id. */
    private static String path(JsonNode path) {
        if (path.isTextual()) {
            return path.textValue();
        } else if (path.has("id")) {
            return path.get("id").textValue();
        }
        Map.Entry<String, JsonNode> operator = path.properties().iterator().next();
        if (operator.getValue().isArray() && operator.getValue().size() == 1) {
            // A sequence of one step is that step. Paths written as text have no other form for it.
            return path(operator.getValue().get(0));
        }
        return operator.getKey()
                + (operator.getValue().isArray()
                        ? StreamSupport.stream(operator.getValue().spliterator(), false)
                                .map(ShapesTest::path)
                                .toList()
                                .toString()
                        : "[" + path(operator.getValue()) + "]");
    }
}
