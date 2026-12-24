package cm.linked.conformance;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.DynamicTest.dynamicTest;

import cm.linked.Ref;
import cm.linked.fixtures.FakeDataset;
import cm.linked.query.Condition;
import cm.linked.query.DynamicShape;
import cm.linked.query.FieldSet;
import cm.linked.query.Query;
import cm.linked.query.Row;
import cm.linked.query.Select;
import cm.linked.query.ShapeType;
import cm.linked.shape.PackageInfo;
import cm.linked.shape.PropertyDefinition;
import cm.linked.shape.ShapeCatalog;
import cm.linked.shape.ShapeDefinition;
import cm.linked.shape.ShapeRegistry;
import cm.linked.storage.LinkedStorage;
import com.fasterxml.jackson.databind.JsonNode;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.TestFactory;

/** Every case of the contract about shape catalogs, but those that read a query from JSON: this library writes it. */
class CatalogsTest {

    @TestFactory
    Stream<DynamicTest> catalogs() {
        return Contract.nextCases("catalogs").stream()
                .filter(one -> !one.get("id").textValue().startsWith("catalogs.decode/"))
                .map(one -> dynamicTest(
                        one.get("id").textValue() + ": " + one.get("title").textValue(), () -> new Run(one).check()));
    }

    private static final class Run {

        private final JsonNode one;
        private final Map<String, ShapeCatalog> catalogs = new HashMap<>();
        private final Map<String, FakeDataset> stores = new LinkedHashMap<>();
        private final List<Query<?>> made = new ArrayList<>();

        Run(JsonNode one) {
            this.one = one;
            one.get("catalogs")
                    .fields()
                    .forEachRemaining(catalog -> catalogs.put(
                            catalog.getKey(),
                            ShapeCatalog.fromJson(
                                    catalog.getKey(), catalog.getValue().toString())));
        }

        void check() {
            List<ShapeDefinition> pinned = new ArrayList<>();
            stores.put("default", new FakeDataset(Run::nothing));
            LinkedStorage.setDefaultDataset(stores.get("default"));
            one.path("pinned").fields().forEachRemaining(pin -> {
                ShapeDefinition shape =
                        ShapeRegistry.global().find(pin.getKey()).orElseThrow();
                stores.put(pin.getValue().textValue(), new FakeDataset(Run::nothing));
                LinkedStorage.setDatasetForShapes(stores.get(pin.getValue().textValue()), shape);
                pinned.add(shape);
            });
            try {
                one.get("steps").forEach(this::step);
            } finally {
                pinned.forEach(LinkedStorage::unsetDatasetForShape);
                LinkedStorage.setDefaultDataset(null);
            }
        }

        private void step(JsonNode step) {
            ShapeCatalog catalog = catalogs.get(step.path("in").textValue());
            if (step.has("error")) {
                RuntimeException refused =
                        assertThrows(RuntimeException.class, () -> within(catalog, () -> run(catalog, step)));
                assertTrue(
                        refused instanceof IllegalArgumentException || refused instanceof IllegalStateException,
                        () -> "Not a deliberate refusal: " + refused);
            } else {
                within(catalog, () -> run(catalog, step));
            }
        }

        private static void within(ShapeCatalog catalog, Runnable code) {
            ShapeCatalog.withShapeCatalog(catalog, () -> {
                code.run();
                return null;
            });
        }

        private void run(ShapeCatalog catalog, JsonNode step) {
            switch (step.get("do").textValue()) {
                case "active" -> assertEquals(
                        step.get("value").textValue(),
                        ShapeCatalog.active().map(ShapeCatalog::name).orElse(null));
                case "nest" -> step.get("steps").forEach(this::step);
                case "shapes" -> assertEquals(
                        texts(step.get("value")),
                        catalog.all().stream().map(ShapeDefinition::id).toList());
                case "shape" -> {
                    if (step.get("value").isNull()) {
                        assertThrows(IllegalArgumentException.class, () -> shape(step));
                    } else {
                        assertEquals(properties(step.get("value")), properties(shape(step)));
                    }
                }
                case "register" -> ShapeRegistry.global()
                        .register(ShapeDefinition.builder(new PackageInfo("@example/catalog"), "New")
                                .build());
                case "limit" -> compare(
                        step,
                        ((Select<?, ?>) made.get(step.get("from").intValue()))
                                .limit(step.get("limit").intValue()));
                default -> compare(step, query(shape(step), step));
            }
        }

        private static String nothing(String query) {
            return query.contains("\"create\"") ? "{\"id\":\"https://data.example.org/1\"}" : "[]";
        }

        private static ShapeType<Row, DynamicShape.Node, DynamicShape.NodeSet, DynamicShape.Data> shape(JsonNode step) {
            return DynamicShape.of(step.get("shape").textValue());
        }

        private static List<String> texts(JsonNode list) {
            return StreamSupport.stream(list.spliterator(), false)
                    .map(JsonNode::textValue)
                    .toList();
        }

        private static List<String> properties(JsonNode expected) {
            List<String> found = new ArrayList<>();
            expected.fields()
                    .forEachRemaining(
                            one -> found.add(one.getKey() + " " + one.getValue().textValue()));
            return found;
        }

        private static List<String> properties(
                ShapeType<Row, DynamicShape.Node, DynamicShape.NodeSet, DynamicShape.Data> shape) {
            return shape.definition().uniqueProperties().stream()
                    .map((PropertyDefinition property) -> property.label() + " " + property.id())
                    .toList();
        }

        private static Query<?> query(
                ShapeType<Row, DynamicShape.Node, DynamicShape.NodeSet, DynamicShape.Data> shape, JsonNode step) {
            return switch (step.get("do").textValue()) {
                case "select" -> {
                    Select<Row, DynamicShape.Node> select = shape.select(
                            FieldSet.of(shape, texts(step.get("fields")).toArray(String[]::new)));
                    yield step.has("where") ? select.where(condition(step)) : select;
                }
                case "count" -> shape.select().where(condition(step)).count();
                case "create" -> shape.create(data(shape, step.get("data")));
                case "update" -> shape.update(data(shape, step.get("data")))
                        .forId(step.get("for").textValue());
                case "delete" -> shape.delete(
                        texts(step.get("ids")).stream().map(Ref::of).toList());
                default -> throw new IllegalArgumentException("A step that this test does not know: " + step);
            };
        }

        private static Function<DynamicShape.Node, Condition> condition(JsonNode step) {
            String[] path = step.at("/where/path").textValue().split("\\.");
            String value = step.at("/where/equals").textValue();
            return start -> {
                DynamicShape.Node node = start;
                for (int i = 0; i < path.length - 1; i++) {
                    node = node.node(path[i]);
                }
                return node.string(path[path.length - 1]).eq(value);
            };
        }

        private static DynamicShape.Data data(
                ShapeType<Row, DynamicShape.Node, DynamicShape.NodeSet, DynamicShape.Data> shape, JsonNode values) {
            DynamicShape.Data data = shape.data();
            for (Map.Entry<String, JsonNode> value : values.properties()) {
                PropertyDefinition property = shape.definition().property(value.getKey());
                data = data.set(value.getKey(), value(property, value.getValue()));
            }
            return data;
        }

        private static Object value(PropertyDefinition property, JsonNode value) {
            if (value.isArray()) {
                return StreamSupport.stream(value.spliterator(), false)
                        .map(member -> value(property, member))
                        .toList();
            } else if (value.has("id")) {
                return Ref.of(value.get("id").textValue());
            } else if (value.isObject()) {
                return data(DynamicShape.of(property.valueShape()), value);
            }
            return value.isTextual()
                    ? value.textValue()
                    : value.isBoolean() ? value.booleanValue() : (Object) value.intValue();
        }

        /** Compares what a query is written as and where it goes, later and in another scope when the step says so. */
        private void compare(JsonNode step, Query<?> query) {
            made.add(query);
            Runnable check = () -> {
                assertEquals(step.get("wire").textValue(), query.toJson());
                if (step.path("send").asBoolean()) {
                    stores.values().forEach(store -> store.sent.clear());
                    query.exec();
                    stores.forEach((name, store) -> assertEquals(
                            name.equals(step.get("store").textValue()) ? List.of(query.toJson()) : List.of(),
                            store.sent));
                }
            };
            if (step.has("then")) {
                within(catalogs.get(step.get("then").textValue()), check);
            } else {
                check.run();
            }
        }
    }
}
