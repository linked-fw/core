package cm.linked.conformance;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.DynamicTest.dynamicTest;

import cm.linked.Prefix;
import cm.linked.Ref;
import cm.linked.query.GraphQueryException;
import cm.linked.query.Query;
import cm.linked.query.UnresolvedContextException;
import cm.linked.storage.QueryFeature;
import cm.linked.storage.RemoteDataset;
import cm.linked.storage.RemoteDatasetException;
import cm.linked.storage.RemoteDatasetUnauthorizedException;
import cm.linked.storage.RemoteDatasetUnreachableException;
import cm.linked.storage.WriteFailure;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.function.Supplier;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.TestFactory;

/** Every case of the contract about the store of a data server, over HTTP. */
class StoreTest {

    private static final ObjectMapper JSON = new ObjectMapper();

    private static final Set<String> HEADERS =
            Set.of("content-type", "accept", "authorization", "x-linked-user-token", "dpop");

    /** Whether somebody is signed in, and whether both headers are there, is for the function of the application. */
    private static final Set<String> DECIDED_BY_THE_APPLICATION = Set.of(
            "store.user-token/system",
            "store.user-token/off",
            "store.user-token/off-text",
            "store.user-token/incomplete");

    @BeforeAll
    static void registerPrefix() {
        Prefix.add("ex", "https://data.example.org/");
    }

    @TestFactory
    Stream<DynamicTest> speaksWithADataServer() {
        return Contract.casesOf("store").stream()
                .filter(one ->
                        !DECIDED_BY_THE_APPLICATION.contains(one.get("id").textValue()))
                .map(one -> dynamicTest(
                        one.get("id").textValue() + ": " + one.get("title").textValue(), () -> check(one)));
    }

    private static void check(JsonNode one) {
        Deque<JsonNode> expected = new ArrayDeque<>();
        String closed = TestServer.closedUrl();
        try (TestServer server = new TestServer(request -> answer(expected.poll()))) {
            RemoteDataset dataset = dataset(one, server.url(), closed);
            for (JsonNode step : one.get("steps")) {
                step.get("exchanges").forEach(expected::add);
                server.requests.clear();
                run(step, dataset, server.url(), closed);
                assertEquals(List.of(), List.copyOf(expected), "Not every request was sent");
                assertEquals(step.get("exchanges").size(), server.requests.size());
                for (int i = 0; i < server.requests.size(); i++) {
                    checkRequest(step.get("exchanges").get(i).get("request"), server.requests.get(i));
                }
                assertEquals(
                        JSON.convertValue(step.get("supports"), Set.class),
                        dataset.supports().stream().map(QueryFeature::key).collect(Collectors.toSet()));
            }
        }
    }

    private static RemoteDataset dataset(JsonNode one, String base, String closed) {
        JsonNode config = one.get("config");
        RemoteDataset.Builder builder =
                RemoteDataset.builder(at(config.path("url").asText(), base, closed));
        if (config.has("token")) {
            builder.token(config.get("token").textValue());
        }
        JsonNode user = one.path("userToken");
        if (!user.isMissingNode()) {
            builder.headers(address -> {
                if (user.path("throws").booleanValue()) {
                    throw new IllegalStateException("no session");
                }
                Map<String, String> headers = new HashMap<>();
                user.path("answers")
                        .fields()
                        .forEachRemaining(header ->
                                headers.put(header.getKey(), header.getValue().asText()));
                return headers;
            });
        }
        return builder.build();
    }

    private static TestServer.Answer answer(JsonNode exchange) {
        if (exchange == null) {
            return new TestServer.Answer(599, Map.of(), "\"a request too many\"");
        }
        JsonNode answer = exchange.get("answer");
        if (answer.textValue() != null) {
            return switch (answer.textValue()) {
                case "closed" -> null;
                case "closed-in-headers" -> new TestServer.Answer(0, Map.of(), "HTTP/1.1 200 OK\r\ncontent-len");
                default -> throw new IllegalArgumentException(answer.textValue());
            };
        }
        Map<String, String> headers = new HashMap<>();
        answer.path("headers")
                .fields()
                .forEachRemaining(
                        one -> headers.put(one.getKey(), one.getValue().textValue()));
        return new TestServer.Answer(
                answer.get("status").intValue(),
                headers,
                answer.path("body").asText(),
                false,
                answer.path("cut").booleanValue());
    }

    private static void checkRequest(JsonNode expected, TestServer.Request sent) {
        assertEquals(expected.get("method").textValue(), sent.method());
        assertEquals(expected.get("path").textValue(), sent.path());
        assertEquals(expected.get("body").textValue(), sent.body());
        for (String name : HEADERS) {
            JsonNode value = expected.get("headers").get(name);
            assertEquals(
                    value == null ? null : value.textValue(), sent.headers().get(name), name);
        }
    }

    private static void run(JsonNode step, RemoteDataset dataset, String base, String closed) {
        Supplier<Object> call = call(step, dataset);
        // The query is there already: its contexts are looked up when it is sent.
        JsonNode user = step.path("contexts").path("user");
        RawCases.CURRENT_USER.set(user.isMissingNode() ? null : Ref.of(user.textValue()));
        try {
            check(step, call, base, closed);
        } finally {
            RawCases.CURRENT_USER.set(null);
        }
    }

    private static void check(JsonNode step, Supplier<Object> call, String base, String closed) {
        if (step.has("error")) {
            RuntimeException problem = assertThrows(RuntimeException.class, call::get);
            checkError(step.get("error"), problem, base, closed);
            boolean unknown = step.path("library").asText().equals("unknown");
            assertEquals(unknown, problem instanceof WriteFailure failure && failure.mayHaveBeenDone());
            // Nor does what is behind it say otherwise.
            assertTrue(unknown || !(problem.getCause() instanceof WriteFailure failure && failure.mayHaveBeenDone()));
            assertTrue(unknown || !problem.getMessage().contains("may have been carried out"));
            return;
        }
        Object value;
        if (step.path("together").asInt(1) > 1) {
            List<CompletableFuture<Object>> calls = Stream.generate(() -> CompletableFuture.supplyAsync(call))
                    .limit(step.get("together").intValue())
                    .toList();
            value = calls.stream().map(CompletableFuture::join).toList().get(0);
        } else {
            value = call.get();
        }
        if (step.path("nothing").booleanValue()) {
            assertNull(value);
        } else {
            assertEquals(numbers(plainDates(step.get("value"))), numbers(JSON.valueToTree(value)));
        }
    }

    /** A dataset hands dates on as they came; the query reads them, which ResultsTest is about. */
    private static JsonNode plainDates(JsonNode value) {
        if (value.isObject() && value.path("@type").asText().equals("xsd:dateTime")) {
            return JSON.createObjectNode().set("__dt", value.get("@value"));
        } else if (value instanceof ArrayNode list) {
            ArrayNode plain = JSON.createArrayNode();
            list.forEach(one -> plain.add(plainDates(one)));
            return plain;
        } else if (value instanceof ObjectNode object) {
            ObjectNode plain = JSON.createObjectNode();
            object.fields().forEachRemaining(one -> plain.set(one.getKey(), plainDates(one.getValue())));
            return plain;
        }
        return value;
    }

    /** The same JSON, whatever class of number holds a value. */
    private static JsonNode numbers(JsonNode value) {
        try {
            return JSON.readTree(JSON.writeValueAsString(value));
        } catch (com.fasterxml.jackson.core.JsonProcessingException e) {
            throw new IllegalStateException(e);
        }
    }

    private static Supplier<Object> call(JsonNode step, RemoteDataset dataset) {
        String argument = step.path("args").path(0).textValue();
        return switch (step.get("call").textValue()) {
            case "init" -> () -> {
                dataset.init();
                return dataset.info();
            };
            case "beginTransaction" -> dataset::beginTransaction;
            case "commit" -> () -> {
                dataset.commit(argument);
                return null;
            };
            case "rollback" -> () -> {
                dataset.rollback(argument);
                return null;
            };
            default -> {
                Query<?> query = CorpusTest.CASES
                        .queries()
                        .get(step.get("query").textValue())
                        .get();
                yield () -> send(query, dataset);
            }
        };
    }

    /** Hands a query to the method for its kind, as the query itself does. */
    private static Object send(Query<?> query, RemoteDataset dataset) {
        String json = query.toJson();
        if (json.startsWith("{\"kind\":\"graph_")) {
            return dataset.graphQuery(query);
        } else if (json.contains("\"op\":\"create\"")) {
            return dataset.createQuery(query);
        } else if (json.contains("\"op\":\"update\"") || json.contains("\"op\":\"upsert\"")) {
            return dataset.updateQuery(query);
        }
        return json.contains("\"op\":\"delete\"") ? dataset.deleteQuery(query) : dataset.readQuery(query);
    }

    /** What this library adds for a write whose outcome is not known. */
    private static final String READ_BACK =
            ". It may have been carried out all the same: read it back before you send it again.";

    private static void checkError(JsonNode expected, RuntimeException problem, String base, String closed) {
        Class<?> type =
                switch (expected.get("name").textValue()) {
                    case "RemoteDatasetError" -> RemoteDatasetException.class;
                    case "RemoteDatasetUnreachableError" -> RemoteDatasetUnreachableException.class;
                    case "RemoteDatasetUnauthorizedError" -> RemoteDatasetUnauthorizedException.class;
                    case "GraphQueryError" -> GraphQueryException.class;
                    case "UnresolvedContextError" -> UnresolvedContextException.class;
                    default -> UnsupportedOperationException.class;
                };
        assertEquals(type, problem.getClass(), problem::toString);
        String code = expected.path("code").textValue();
        if (problem instanceof RemoteDatasetException remote) {
            assertEquals(at(expected.get("url").textValue(), base, closed), remote.url());
            assertEquals(expected.get("status").intValue(), remote.status());
            assertEquals(code, remote.code());
            if (expected.has("detail")) {
                assertEquals(expected.get("detail").textValue(), remote.detail());
            }
            if (expected.has("message")) {
                assertEquals(
                        at(expected.get("message").textValue(), base, closed),
                        remote.getMessage().replace(READ_BACK, ""));
                assertTrue(remote.mayHaveBeenDone() || !remote.getMessage().contains(READ_BACK));
            } else {
                String start = at(expected.get("messageStart").textValue(), base, closed);
                assertTrue(remote.getMessage().startsWith(start), remote.getMessage());
            }
        } else if (problem instanceof GraphQueryException graph) {
            assertEquals(code, graph.code());
        }
        assertFalse(problem.toString().contains("secret-1"));
    }

    private static String at(String text, String base, String closed) {
        return text.replace("{base}", base).replace("{closed}", closed);
    }
}
