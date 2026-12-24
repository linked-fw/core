package cm.linked.processor;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import cm.linked.processor.Compiler.Problem;
import cm.linked.processor.Compiler.Result;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** What the annotation processor generates, and what it says about wrong declarations. */
class ProcessorTest {

    private static final String START =
            """
            package acme.crm;
            import cm.linked.*;
            import cm.linked.shape.*;
            import java.util.*;
            import java.time.*;
            """;

    private static final Map<String, String> PACKAGE =
            Map.of("acme.crm.package-info", "@cm.linked.shape.LinkedPackage(name = \"@acme/crm\") package acme.crm;");

    private static Result compile(String declarations) {
        Map<String, String> files = new java.util.TreeMap<>(PACKAGE);
        files.put("acme.crm.Shapes", START + declarations);
        return Compiler.compile(files);
    }

    private static String shape(String member) {
        return "@LinkedShape interface Thing extends Shape { " + member + " }";
    }

    private static String errorOf(String declarations) {
        List<Problem> errors = compile(declarations).errors();
        assertTrue(!errors.isEmpty(), "No error");
        return errors.get(0).message();
    }

    @Test
    void generatesAModelWithoutWarnings() {
        Result result = compile(
                shape(
                        """
                @Property(path = "https://acme.example/name") String name();
                @Property(path = "https://acme.example/born") LocalDate born();
                @Property(path = "https://acme.example/parts") Set<Thing> parts();
                @Property(path = "https://acme.example/tags") List<String> tags();
                """));
        assertEquals(List.of(), result.problems());
        assertEquals(
                "acme.crm.Thing_$Provider\n",
                result.generated().get("META-INF/services/cm.linked.shape.ShapeProvider"));
        String model = result.generated().get("acme.crm.Thing_");
        assertTrue(model.contains("public final StringPath name;"), model);
        assertTrue(model.contains("public final DateTimePath<LocalDate> born;"), model);
        assertTrue(model.contains("public final ListPath tags;"), model);
        assertTrue(model.contains("Thing_.NodeSet parts()"), model);
    }

    @Test
    void keepsShapesThatNameEachOther() {
        Result result = compile(
                """
                @LinkedShape interface Person extends Shape {
                    @Property(path = "https://acme.example/employer") Company employer();
                }
                @LinkedShape interface Company extends Shape {
                    @Property(path = "https://acme.example/staff") Set<Person> staff();
                    @Property(path = "https://acme.example/parent") Company parent();
                }
                """);
        assertEquals(List.of(), result.problems());
    }

    /** Labels that are also methods of every node, of every object, or words of Java. */
    @Test
    void keepsClashingNamesApart() {
        Result result = compile(
                shape(
                        """
                @Property(path = "https://acme.example/a") Set<Thing> size();
                @Property(path = "https://acme.example/b") Thing select();
                @Property(path = "https://acme.example/c") String str();
                @Property(path = "https://acme.example/d", label = "class") String clazz();
                @Property(path = "https://acme.example/e") Set<Thing> selectAll();
                @Property(path = "https://acme.example/f") Integer eq();
                @Property(path = "https://acme.example/g") Thing rdfType();
                @Property(path = "https://acme.example/h") Thing unset();
                @Property(path = "https://acme.example/l") String forceUnset();
                @Property(path = "https://acme.example/i", label = "toString") Thing text();
                @Property(path = "https://acme.example/j", label = "hashCode") Set<Thing> hash();
                @Property(path = "https://acme.example/k", label = "getClass") Thing kind();
                """));
        assertEquals(List.of(), result.problems());
        assertTrue(result.generated().get("acme.crm.Thing_").contains("\"hashCode\""));
    }

    /** Shapes with the names of what a generated model uses. */
    @Test
    void keepsNamesOfShapesApart() {
        StringBuilder shapes = new StringBuilder();
        List<String> names = List.of(
                "Node",
                "NodeSet",
                "Data",
                "Provider",
                "Route",
                "Select",
                "Selection",
                "StringPath",
                "Function",
                "List",
                "Collection",
                "Ref",
                "ShapeType",
                "Property_",
                "NodePath",
                "NodeData",
                "Instant",
                "Condition");
        for (String name : names) {
            shapes.append(
                    """
                    @LinkedShape interface %s extends Shape {
                        @Property(path = "https://acme.example/a") Set<%s> others();
                        @Property(path = "https://acme.example/b") String text();
                        @Property(path = "https://acme.example/c") Set<Node> nodes();
                    }
                    """
                            .formatted(name, name));
        }
        assertEquals(List.of(), compile(shapes.toString()).problems());
    }

    @Test
    void readsShapesInOtherShapes() {
        Result result = compile(
                """
                interface Shapes {
                    @LinkedShape interface Order extends Shape {
                        @Property(path = "https://acme.example/line", owned = true) Set<Line> lines();
                    }
                    @LinkedShape interface Line extends Shape {
                        @Property(path = "https://acme.example/amount") int amount();
                    }
                }
                """);
        assertEquals(List.of(), result.problems());
        assertTrue(result.generated().containsKey("acme.crm.Shapes_Order_"), result.generated()::toString);
    }

    @Test
    void findsThePackageAbove() {
        Result result = Compiler.compile(Map.of(
                "acme.crm.package-info",
                PACKAGE.get("acme.crm.package-info"),
                "acme.crm.sales.Deal",
                "package acme.crm.sales; import cm.linked.shape.*;"
                        + " @LinkedShape public interface Deal extends Shape {}"));
        assertEquals(List.of(), result.problems());
        assertTrue(result.generated().get("acme.crm.sales.Deal_").contains("@acme/crm"));
    }

    @Test
    void allowsMethodsWithABody() {
        assertEquals(
                List.of(),
                compile(shape("@Property(path = \"https://acme.example/n\") String name();"
                                + " default String shout() { return name() + \"!\"; }"))
                        .problems());
    }

    @Test
    void reportsEveryWrongShape() {
        List<Problem> errors = compile(
                        """
                        @LinkedShape interface A extends Shape { String name(); }
                        @LinkedShape interface B extends Shape { @Property(path = "nope") String name(); }
                        """)
                .errors();
        assertEquals(List.of(6L, 7L), errors.stream().map(Problem::line).toList());
    }

    /** As in every other implementation, disallowing only works where the inherited property says how many it takes. */
    @Test
    void warnsWhenDisallowingDoesNothing() {
        String shapes =
                """
                @LinkedShape interface Old extends Shape {
                    @Property(path = "https://acme.example/n") Set<String> notes();
                    @Property(path = "https://acme.example/m", maxCount = 3) Set<String> marks();
                    @Property(path = "https://acme.example/o") String one();
                }
                @LinkedShape interface New extends Old {
                    @Override @Disallowed %s Set<String> notes();
                    @Override @Disallowed Set<String> marks();
                    @Override @Disallowed String one();
                }
                """;
        List<Problem> problems = compile(shapes.formatted("")).problems();
        assertEquals(1, problems.size(), problems::toString);
        assertTrue(problems.get(0).message().contains("'notes'"), problems::toString);
        assertFalse(problems.get(0).error());
        assertEquals(
                List.of(),
                compile(shapes.formatted("@SuppressWarnings(\"linked\")")).problems());
    }

    @Test
    void takesBackADeactivation() {
        Result result = compile(
                """
                @LinkedShape interface Old extends Shape {
                    @Property(path = "https://acme.example/n", deactivated = true) String note();
                }
                @LinkedShape interface New extends Old {
                    @Override @Property(path = "https://acme.example/n", deactivated = false) String note();
                }
                """);
        assertEquals(List.of(), result.problems());
        assertTrue(result.generated().get("acme.crm.New_").contains(".deactivated(false)"));
    }

    @ParameterizedTest
    @CsvSource(
            delimiter = '|',
            quoteCharacter = '\0',
            textBlock =
                    """
                    String name();                                                          | needs @Property(path = "…")
                    @Property(path = "https://a.example/n") String name(int x);             | without parameters
                    @Property(path = "nope") String name();                                 | full IRI or a prefixed name
                    @Property(path = "https://a.example/n") Optional<String> name();        | Declare the value itself
                    @Property(path = "https://a.example/n") LocalDateTime at();             | Declare Instant, OffsetDateTime or ZonedDateTime
                    @Property(path = "https://a.example/n") Set tags();                     | Say what is in it: Set<String>
                    @Property(path = "https://a.example/n") Thread worker();                | Annotate it with @LinkedShape
                    @Property(path = "https://a.example/n") DayOfWeek day();                | An enum has no IRI
                    @Property(path = "https://a.example/n") List<Thing> parts();            | members of a list have no shape
                    @Property(path = "https://a.example/n") Set<Set<String>> tags();        | collection of collections
                    @Property(path = "https://a.example/n", maxCount = 1) Set<String> a();  | declare it without the Set
                    @Property(path = "https://a.example/n", maxCount = 3) String a();       | declare a Set
                    @Property(path = "https://a.example/n", maxCount = 0) String a();       | @Disallowed
                    @Property(path = "https://a.example/n", required = true, minCount = 1) String a(); | give one of them
                    @Property(path = "https://a.example/n", datatype = XSD.INTEGER) String a(); | not of the declared type
                    @Property(path = "https://a.example/n", datatype = "xsd:string") String a(); | takes a full IRI
                    @Property(path = "https://a.example/n", valueClass = "https://a.example/C") String a(); | valueClass is for relations
                    @Property(path = "https://a.example/n", in = {"1", "x"}) Integer a();   | "x" is none
                    @Property(path = "https://a.example/n", pattern = "(") String a();      | pattern
                    @Disallowed String a();                                                 | inherits no such property
                    """)
    void explains(String member, String message) {
        String error = errorOf(shape(member));
        assertTrue(error.contains(message), error);
    }

    /** Names that are apart in the interface, and not in the model. */
    @ParameterizedTest
    @CsvSource({
        "Thing size, Thing size_, size_",
        "String set, String set_, set_",
        "String node, String Node, unsetNode",
        "Set<Thing> tags, String addTags, addTags",
        "Set<Thing> tags, Thing unsetTags, unsetTags"
    })
    void refusesNamesThatMeetInTheModel(String one, String other, String method) {
        List<Problem> errors = compile(
                        """
                        @LinkedShape interface Thing extends Shape {
                            @Property(path = "https://a.example/1") %s();
                            @Property(path = "https://a.example/2") %s();
                        }
                        """
                                .formatted(one, other))
                .errors();
        assertEquals(1, errors.size(), errors::toString);
        assertTrue(errors.get(0).message().contains("both need a method " + method + " in"), errors::toString);
        assertEquals(8, errors.get(0).line());
    }

    /** They would be left out of the shape. */
    @ParameterizedTest
    @ValueSource(
            strings = {
                "@Property(path = \"https://a.example/n\") default String name() { return null; }",
                "@Property(path = \"https://a.example/n\") static String name() { return null; }",
                "@Property(path = \"https://a.example/n\") private String name() { return null; }",
                "@Disallowed default String name() { return null; }"
            })
    void refusesAPropertyWithABody(String member) {
        String error = errorOf(shape(member));
        assertTrue(error.contains("A property is a method without a body"), error);
    }

    @Test
    void refusesTwoShapesWithOneIri() {
        List<Problem> errors = compile(
                        """
                        @LinkedShape interface Order extends Shape {}
                        @LinkedShape(name = "Order") interface Sale extends Shape {}
                        """)
                .errors();
        assertEquals(1, errors.size(), errors::toString);
        assertTrue(
                errors.get(0).message().contains("Order has the IRI https://linked.cm/shape/crm/Order too"),
                errors::toString);
        assertEquals(
                List.of(),
                compile(
                                """
                                @LinkedShape interface Order extends Shape {}
                                @LinkedShape(name = "Order", discovered = false) interface Sale extends Shape {}
                                """)
                        .errors());
    }

    @Test
    void explainsWrongForms() {
        assertTrue(errorOf("@LinkedShape class Thing {}").contains("A shape is an interface"));
        assertTrue(errorOf("@LinkedShape interface Thing {}").contains("extends Shape, or another shape"));
        assertTrue(errorOf("interface Odd extends Shape {} @LinkedShape interface Thing extends Odd {}")
                .contains("Odd is no @LinkedShape"));
        assertTrue(errorOf("@LinkedShape interface Thing<T> extends Shape {}").contains("type parameters"));
        assertTrue(errorOf("@LinkedShape(targetClass = \"Thing\") interface Thing extends Shape {}")
                .contains("targetClass takes a full IRI"));
        assertTrue(errorOf(shape("@Property(path = \"https://a.example/n\") String a();"
                        + " @Property(path = \"https://a.example/m\", label = \"a\") String b();"))
                .contains("label 'a' too"));
        assertTrue(errorOf("interface Plain { @Property(path = \"https://a.example/n\") String a(); }")
                .contains("only means something in an interface with @LinkedShape"));
        assertTrue(Compiler.compile(Map.of(
                        "lost.Thing",
                        "package lost; @cm.linked.shape.LinkedShape interface Thing"
                                + " extends cm.linked.shape.Shape {}"))
                .errors()
                .get(0)
                .message()
                .contains("@LinkedPackage(name = \"@acme/crm\") to lost"));
    }
}
