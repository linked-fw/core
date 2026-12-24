package cm.linked.conformance;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.DynamicTest.dynamicTest;

import cm.linked.Prefix;
import cm.linked.fixtures.FakeDataset;
import cm.linked.query.AnswerException;
import cm.linked.query.Query;
import cm.linked.query.Row;
import cm.linked.query.Select;
import cm.linked.query.SelectOne;
import cm.linked.storage.Dataset;
import cm.linked.storage.RemoteDataset;
import com.fasterxml.jackson.databind.JsonNode;
import java.util.function.Supplier;
import java.util.stream.Stream;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.TestFactory;

/** What a query makes of an answer. */
class ResultsTest {

    @BeforeAll
    static void registerPrefix() {
        Prefix.add("ex", "https://data.example.org/");
    }

    @TestFactory
    Stream<DynamicTest> readsAnswers() {
        return Contract.nextCases("results").stream()
                .map(one -> dynamicTest(
                        one.get("id").textValue() + ": " + one.get("title").textValue(),
                        () -> check(one, FakeDataset.answering(one.get("answer").textValue()))));
    }

    /**
     * The cases that the test server of the contract answers in the same way, against that server. {@code
     * LINKED_REFERENCE_SERVER} is its url, and its token is {@code T}.
     */
    @TestFactory
    Stream<DynamicTest> readsTheAnswersOfAServer() {
        String url = System.getenv("LINKED_REFERENCE_SERVER");
        Assumptions.assumeTrue(url != null, "LINKED_REFERENCE_SERVER is not set");
        return Contract.nextCases("results").stream()
                .filter(one -> one.path("reference").booleanValue())
                .map(one -> dynamicTest(one.get("id").textValue(), () -> {
                    TestServer.reset(url, "T");
                    check(one, new RemoteDataset(url, "T"));
                }));
    }

    private static void check(JsonNode one, Dataset dataset) {
        Supplier<? extends Query<?>> made =
                CorpusTest.CASES.queries().get(one.get("query").textValue());
        assertNotNull(made, () -> "No query for " + one.get("query"));
        Query<?> query = made.get();
        if (one.has("misfit")) {
            AnswerException problem = assertThrows(AnswerException.class, () -> query.exec(dataset));
            assertEquals(one.get("misfit").textValue(), problem.field() == null ? "" : problem.field());
            assertTrue(problem.getMessage().contains(one.get("misfit").textValue()), problem.getMessage());
            return;
        }
        if (!dataset.supports().containsAll(query.requires())) {
            assertThrows(UnsupportedOperationException.class, () -> query.exec(dataset));
            return;
        }
        JsonNode value = one.get("value");
        String rows = query.toJson().contains("\"sortBy\"") ? "sorted rows" : "rows";
        if (query instanceof Select<?, ?> select) {
            Values.check(value, select.as(Row.class).exec(dataset), rows);
        } else if (query instanceof SelectOne<?, ?> select) {
            Values.check(value, select.as(Row.class).exec(dataset), "row");
        }
        Object typed;
        try {
            typed = query.exec(dataset);
        } catch (IllegalArgumentException renamed) {
            // The interface of the shape has no method for a name that the query made up, and the refusal says so.
            assertTrue(renamed.getMessage().contains("as(Row.class)"), renamed.getMessage());
            return;
        }
        boolean ofMany = value.path("id").asText("-").isEmpty();
        if (ofMany) {
            // An update of many nodes answers {"id": ""}, which says nothing.
            assertEquals(null, typed);
        } else {
            Values.check(value, typed, rows);
        }
    }
}
