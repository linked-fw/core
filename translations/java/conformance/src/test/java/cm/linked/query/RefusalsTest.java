package cm.linked.query;

import static cm.linked.query.Linked.concat;
import static cm.linked.query.Linked.iri;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import cm.linked.Ref;
import cm.linked.fixtures.people.Person_;
import cm.linked.processor.Compiler;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.function.Executable;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

/** What the JSON has no form for is refused, not written as something else. */
class RefusalsTest {

    private static void refused(String part, Executable query) {
        String message = assertThrows(RuntimeException.class, query).getMessage();
        assertTrue(message.contains(part), message);
    }

    @Test
    void keepsAFilterOrRefusesIt() {
        refused("would be lost", () -> Person_.select(p -> p.name)
                .where(p -> p.friends().filter(f -> f.name.eq("Moa")).size().gt(1)));
        refused("would be lost", () -> Person_.select(
                        p -> p.friends().filter(f -> f.name.eq("Moa")).friends().size())
                .toJson());
    }

    @Test
    void sortsBySomething() {
        refused("something to sort by", () -> Person_.select(p -> p.name).orderBy(p -> Linked.fields()));
    }

    @Test
    void addsNoSecondFilterForAPath() {
        FieldSet chess = FieldSet.of(Person_.SHAPE, p -> p.friends().filter(f -> f.hobby.eq("Chess")).name);
        FieldSet go = FieldSet.of(Person_.SHAPE, p -> p.friends().filter(f -> f.hobby.eq("Go")).name);
        assertThrows(IllegalArgumentException.class, () -> FieldSet.merge(chess, go));
        assertEquals(chess.toJson(), FieldSet.merge(chess, chess).toJson());
    }

    /** Java joins texts with the {@code toString} of whatever else is there. */
    @Test
    void doesNotCompareWithTheTextOfAPath() {
        for (Function<Person_.Node, String> text : List.<Function<Person_.Node, String>>of(
                p -> "Dr. " + p.hobby,
                p -> p.friends() + "",
                p -> "" + p.name.length(),
                p -> String.valueOf(p.name.eq("x")),
                p -> "x" + p.friends().any(f -> f.name.eq("x")),
                p -> "" + p.friends().size(),
                p -> "" + Context.named("user"))) {
            refused("concat(", () -> Person_.select(p -> p.name).where(p -> p.name.eq(text.apply(p))));
            refused("concat(", () -> Person_.update((d, p) -> d.name(text.apply(p)))
                    .forId(iri("urn:p"))
                    .toJson());
            refused("concat(", () -> Person_.select(
                            p -> concat(p.name, text.apply(p)).as("x"))
                    .toJson());
        }
    }

    @Test
    void namesFieldsWithSomething() {
        refused("must not be empty", () -> Person_.select(p -> p.name.as("")));
    }

    @Test
    void endsWithTheTransaction() {
        TransactionQuery query = Person_.select(p -> p.name).inTransaction("t-1");
        assertEquals(query.toJson(), query.inTransaction("t-1").toJson());
        refused("already runs", () -> query.inTransaction("t-2"));
        refused("empty", () -> Person_.count().inTransaction(null));
    }

    /** The order of a hash set can differ between two runs of a program. */
    @Test
    void ordersSetsThatHaveNoOrder() {
        List<Integer> ages = List.of(100, 33, 1, 64, 17);
        assertEquals(
                Person_.select(p -> p.name).where(p -> p.name.in("a", "b", "c")).toJson(),
                Person_.select(p -> p.name)
                        .where(p -> p.name.in(java.util.Set.of("c", "a", "b")))
                        .toJson());
        assertTrue(Person_.select(p -> p.name)
                .forIds(new HashSet<>(
                        ages.stream().map(age -> Ref.of("urn:" + age)).toList()))
                .toJson()
                .contains("[\"urn:1\",\"urn:100\",\"urn:17\",\"urn:33\",\"urn:64\"]"));
    }

    @Test
    void takesLongListsAndRefusesDeepNesting() {
        List<String> names = IntStream.range(0, 10_000).mapToObj(i -> "n" + i).toList();
        assertTrue(Person_.select(p -> p.name)
                .where(p -> p.name.in(names))
                .toJson()
                .contains("\"n9999\""));
        refused("nested too deeply", () -> Person_.select(p -> p.name)
                .where(p -> names.stream()
                        .map(p.name::eq)
                        .reduce(BooleanExpression::or)
                        .orElseThrow())
                .toJson());
    }

    @ParameterizedTest
    @CsvSource(
            delimiter = '|',
            textBlock =
                    """
                    Person_.select(p -> p.name).where(p -> p.friends().size().gt(p.pets().size()))     | SizeExpression cannot be converted to Number
                    Person_.select(p -> p.friends().size().plus(1).as("x"))                            | cannot find symbol
                    Person_.select(p -> p.name).where(p -> p.name.length().gt(p.friends().size()))     | SizeExpression cannot be converted
                    Person_.select(p -> p.name).where(p -> p.name.eq("x").and(p.isRealPerson))         | BooleanPath cannot be converted
                    Person_.select(p -> p.name).where(p -> p.isRealPerson)                             | BooleanPath cannot be converted to Condition
                    Person_.select(p -> p.name).inTransaction("t").where(p -> p.name.eq("x"))          | cannot find symbol
                    Person_.update(p -> p.name("x")).inTransaction("t").where(p -> p.name.eq("y"))     | cannot find symbol
                    """)
    void doesNotCompile(String code, String message) {
        String source =
                "package acme; import cm.linked.fixtures.people.*; interface Wrong { static Object query() { return "
                        + code + "; } }";
        List<Compiler.Problem> errors =
                Compiler.compile(Map.of("acme.Wrong", source)).errors();
        assertFalse(errors.isEmpty());
        assertTrue(errors.toString().contains(message), errors::toString);
    }
}
