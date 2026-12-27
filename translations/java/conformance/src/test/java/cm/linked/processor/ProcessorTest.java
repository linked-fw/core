package cm.linked.processor;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import cm.linked.ontology.Xsd;
import cm.linked.processor.Compiler.Problem;
import cm.linked.processor.Compiler.Result;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/** What the annotation processor generates, and what it says about wrong declarations. */
class ProcessorTest {

    private static final String START =
            """
            package acme.crm;
            import cm.linked.ontology.*;
            import cm.linked.shape.*;
            import java.util.*;
            import java.time.*;
            """;

    private static final Map<String, String> PACKAGE =
            Map.of("acme.crm.package-info", "@cm.linked.shape.LinkedPackage(name = \"@acme/crm\") package acme.crm;");

    private static final Pattern NAME = Pattern.compile("(?:interface|class) (\\w+)");

    /** Compiles each shape in a file of its own. */
    private static Result compile(String declarations) {
        Map<String, String> files = new java.util.TreeMap<>(PACKAGE);
        for (String declaration : declarations.split("(?m)(?=^@LinkedShape)")) {
            Matcher name = NAME.matcher(declaration);
            files.put("acme.crm." + (name.find() ? name.group(1) : "Shapes"), START + declaration);
        }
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
                @LiteralProperty(path = "https://acme.example/name") String name();
                @LiteralProperty(path = "https://acme.example/born") LocalDate born();
                @ObjectProperty(path = "https://acme.example/parts") Set<Thing> parts();
                @LiteralProperty(path = "https://acme.example/tags") List<String> tags();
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

    /** The other languages have one type for whole numbers and one for the rest, and the shapes must be the same. */
    @Test
    void givesNumbersOneDatatypeForEachKind() {
        Map<String, String> datatypes = Map.ofEntries(
                Map.entry("byte", "integer"),
                Map.entry("short", "integer"),
                Map.entry("int", "integer"),
                Map.entry("long", "integer"),
                Map.entry("Byte", "integer"),
                Map.entry("Short", "integer"),
                Map.entry("Integer", "integer"),
                Map.entry("Long", "integer"),
                Map.entry("java.math.BigInteger", "integer"),
                Map.entry("float", "double"),
                Map.entry("double", "double"),
                Map.entry("Float", "double"),
                Map.entry("Double", "double"),
                Map.entry("java.math.BigDecimal", "decimal"));
        List<String> types = List.copyOf(datatypes.keySet());
        StringBuilder members = new StringBuilder();
        for (int i = 0; i < types.size(); i++) {
            members.append("@LiteralProperty(path = \"https://a.example/n\", required = true) ")
                    .append(types.get(i))
                    .append(" n" + i + "();\n");
        }
        String model = compile(shape(members.toString())).generated().get("acme.crm.Thing_");
        for (int i = 0; i < types.size(); i++) {
            String property = model.substring(model.indexOf("literal(\"n" + i + "\")"));
            Matcher datatype = Pattern.compile("XMLSchema#(\\w+)").matcher(property);
            assertTrue(datatype.find());
            assertEquals(datatypes.get(types.get(i)), datatype.group(1), types.get(i));
        }
        assertEquals(
                Xsd.long_,
                cm.linked.fixtures.people.Metric_.SHAPE
                        .definition()
                        .property("views")
                        .datatype());
    }

    @Test
    void keepsShapesThatNameEachOther() {
        Result result = compile(
                """
                @LinkedShape interface Person extends Shape {
                    @ObjectProperty(path = "https://acme.example/employer") Company employer();
                }
                @LinkedShape interface Company extends Shape {
                    @ObjectProperty(path = "https://acme.example/staff") Set<Person> staff();
                    @ObjectProperty(path = "https://acme.example/parent") Company parent();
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
                @ObjectProperty(path = "https://acme.example/a") Set<Thing> size();
                @ObjectProperty(path = "https://acme.example/b") Thing select();
                @LiteralProperty(path = "https://acme.example/c") String str();
                @LiteralProperty(path = "https://acme.example/d", label = "class") String clazz();
                @ObjectProperty(path = "https://acme.example/e") Set<Thing> selectAll();
                @LiteralProperty(path = "https://acme.example/f") Integer eq();
                @ObjectProperty(path = "https://acme.example/g") Thing rdfType();
                @ObjectProperty(path = "https://acme.example/h") Thing unset();
                @LiteralProperty(path = "https://acme.example/l") String forceUnset();
                @ObjectProperty(path = "https://acme.example/i", label = "toString") Thing text();
                @ObjectProperty(path = "https://acme.example/j", label = "hashCode") Set<Thing> hash();
                @ObjectProperty(path = "https://acme.example/k", label = "getClass") Thing kind();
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
                        @ObjectProperty(path = "https://acme.example/a") Set<%s> others();
                        @LiteralProperty(path = "https://acme.example/b") String text();
                        @ObjectProperty(path = "https://acme.example/c") Set<Node> nodes();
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
                        @ObjectProperty(path = "https://acme.example/line", contains = true) Set<Line> lines();
                    }
                    @LinkedShape interface Line extends Shape {
                        @LiteralProperty(path = "https://acme.example/amount") int amount();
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
                compile(shape("@LiteralProperty(path = \"https://acme.example/n\") String name();"
                                + " default String shout() { return name() + \"!\"; }"))
                        .problems());
    }

    @Test
    void reportsEveryWrongShape() {
        List<Problem> errors = compile(
                        """
                        @LinkedShape interface A extends Shape { String name(); }
                        @LinkedShape interface B extends Shape { @LiteralProperty(path = "nope") String name(); }
                        """)
                .errors();
        assertEquals(List.of(6L, 6L), errors.stream().map(Problem::line).toList());
        assertNotEquals(errors.get(0).message(), errors.get(1).message());
    }

    /** It does not matter what the inherited property says about how many values it takes. */
    @Test
    void disallowsAnyInheritedProperty() {
        Compiler.Result result = compile(
                """
                @LinkedShape interface Old extends Shape {
                    @LiteralProperty(path = "https://acme.example/n") Set<String> notes();
                    @LiteralProperty(path = "https://acme.example/m", maxCount = 3) Set<String> marks();
                    @LiteralProperty(path = "https://acme.example/o") String one();
                }
                @LinkedShape interface New extends Old {
                    @Override @Disallowed Set<String> notes();
                    @Override @Disallowed Set<String> marks();
                    @Override @Disallowed String one();
                }
                @LinkedShape interface Newer extends New {
                    @Override @LiteralProperty(path = "https://acme.example/o", maxLength = 3) String one();
                }
                """);
        assertEquals(List.of(), result.problems());
    }

    @ParameterizedTest
    @CsvSource(
            delimiter = '|',
            quoteCharacter = '\0',
            textBlock =
                    """
                    @LinkedOntology(name = "a") class A {}                                                | needs its namespace
                    @LinkedOntology(name = "A b") class A { static final String NAMESPACE = "https://a.example/"; } | cannot be the name
                    @LinkedOntology(name = "a") class A { static final String NAMESPACE = ""; }           | needs a namespace
                    @LinkedOntology(name = "a", suggestedPrefix = "1") class A { static final String NAMESPACE = "https://a.example/"; } | cannot be a prefix
                    """)
    void explainsOntologies(String declaration, String message) {
        String error = errorOf(declaration);
        assertTrue(error.contains(message), error);
    }

    @Test
    void refusesTwoOntologiesWithOneName() {
        String error = errorOf(
                """
                @LinkedOntology(name = "a") class A { static final String NAMESPACE = "https://a.example/"; }
                @LinkedOntology(name = "a") class B { static final String NAMESPACE = "https://b.example/"; }
                """);
        assertTrue(error.contains("has the name \"a\" in this package too"), error);
    }

    @Test
    void takesBackADeactivation() {
        Result result = compile(
                """
                @LinkedShape interface Old extends Shape {
                    @LiteralProperty(path = "https://acme.example/n", deactivated = true) String note();
                }
                @LinkedShape interface New extends Old {
                    @Override @LiteralProperty(path = "https://acme.example/n", deactivated = false) String note();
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
                    String name();                                                          | needs @LiteralProperty(path = …)
                    @LiteralProperty(path = "https://a.example/n") String name(int x);             | without parameters
                    @LiteralProperty(path = "nope") String name();                                 | full IRI or a prefixed name
                    @LiteralProperty(path = "https://a.example/n") Optional<String> name();        | Declare the value itself
                    @ObjectProperty(path = "https://a.example/n") LocalDateTime at();             | Declare Instant, OffsetDateTime or ZonedDateTime
                    @ObjectProperty(path = "https://a.example/n") Set tags();                     | Say what is in it: Set<String>
                    @ObjectProperty(path = "https://a.example/n") Thread worker();                | Annotate it with @LinkedShape
                    @ObjectProperty(path = "https://a.example/n") DayOfWeek day();                | An enum has no IRI
                    @ObjectProperty(path = "https://a.example/n") List<Thing> parts();            | members of a list have no shape
                    @ObjectProperty(path = "https://a.example/n") Set<Set<String>> tags();        | collection of collections
                    @LiteralProperty(path = "https://a.example/n", maxCount = 1) Set<String> a();  | declare it without the Set
                    @LiteralProperty(path = "https://a.example/n", maxCount = 3) String a();       | declare a Set
                    @LiteralProperty(path = "https://a.example/n", maxCount = 0) String a();       | @Disallowed
                    @LiteralProperty(path = "https://a.example/n", required = true, minCount = 1) String a(); | give one of them
                    @LiteralProperty(path = "https://a.example/n", datatype = Xsd.integer) String a(); | not of the declared type
                    @LiteralProperty(path = "https://a.example/n", datatype = "xsd:string") String a(); | takes a full IRI
                    @LiteralProperty(path = "https://a.example/n", in = {"1", "x"}) Integer a();   | "x" is none
                    @LiteralProperty(path = "https://a.example/n") cm.linked.TypedLiteral a();     | Say what the datatype of these values is
                    @LiteralProperty(path = "https://a.example/n", datatype = Xsd.time) cm.linked.TypedLiteral a(); | not of the declared type
                    @LiteralProperty(path = "https://a.example/n", datatype = "urn:d", in = "x") cm.linked.TypedLiteral a(); | in takes strings
                    @ObjectProperty(path = "https://a.example/n", datatype = "urn:d") cm.linked.TypedLiteral a(); | use @LiteralProperty
                    @LiteralProperty(path = "https://a.example/n", pattern = "(") String a();      | pattern
                    @LiteralProperty(path = "https://a.example/n") Set<Thing> a();                | use @ObjectProperty
                    @ObjectProperty(path = "https://a.example/n") Set<String> a();                | use @LiteralProperty
                    @ObjectProperty(path = "https://a.example/n") Object a();                     | use @LinkedProperty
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
                            %s(path = "https://a.example/1") %s();
                            %s(path = "https://a.example/2") %s();
                        }
                        """
                                .formatted(annotation(one), one, annotation(other), other))
                .errors();
        assertEquals(1, errors.size(), errors::toString);
        assertTrue(errors.get(0).message().contains("both need a method " + method + " in"), errors::toString);
        assertEquals(8, errors.get(0).line());
    }

    private static String annotation(String member) {
        return member.startsWith("String") ? "@LiteralProperty" : "@ObjectProperty";
    }

    /** They would be left out of the shape. */
    @ParameterizedTest
    @ValueSource(
            strings = {
                "@LiteralProperty(path = \"https://a.example/n\") default String name() { return null; }",
                "@ObjectProperty(path = \"https://a.example/n\") static String name() { return null; }",
                "@ObjectProperty(path = \"https://a.example/n\") private String name() { return null; }",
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
        assertTrue(errorOf(shape("@LiteralProperty(path = \"https://a.example/n\") String a();"
                        + " @LiteralProperty(path = \"https://a.example/m\", label = \"a\") String b();"))
                .contains("label 'a' too"));
        assertTrue(errorOf("interface Plain { @LiteralProperty(path = \"https://a.example/n\") String a(); }")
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
