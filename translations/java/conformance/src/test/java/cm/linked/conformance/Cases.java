package cm.linked.conformance;

import static org.junit.jupiter.api.Assertions.assertThrows;

import cm.linked.fixtures.FakeDataset;
import cm.linked.query.AnswerException;
import cm.linked.query.FieldSet;
import cm.linked.query.Query;
import cm.linked.query.QueryExtension;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.function.Supplier;

/** Collects the cases of the wire contract as queries of this library. */
final class Cases {

    private final Map<String, Entry> entries = new LinkedHashMap<>();
    private final Map<String, Supplier<? extends Query<?>>> queries = new LinkedHashMap<>();
    private String feature;

    /** What this library makes of a case. */
    sealed interface Entry {}

    /**
     * A query that gives JSON.
     *
     * @param json builds it and gives its JSON
     */
    record Wire(Supplier<String> json) implements Entry {}

    /**
     * A query that is refused where it is built or written.
     *
     * @param json builds it and gives its JSON
     */
    record Refused(Supplier<String> json) implements Entry {}

    /**
     * A query that does not compile.
     *
     * @param reason why the library does not let it be written
     * @param code the query as somebody would try to write it
     * @param error a part of what the compiler says
     */
    record DoesNotCompile(String reason, String code, String error) implements Entry {}

    /**
     * A query that core refuses, and this library writes as core writes another case.
     *
     * @param other the case with the same meaning
     * @param json builds it and gives its JSON
     */
    record SameAs(String other, Supplier<String> json) implements Entry {}

    Cases feature(String id) {
        this.feature = id;
        return this;
    }

    Cases query(String name, Supplier<? extends Query<?>> query) {
        queries.put(feature + "/" + name, query);
        return put(name, new Wire(() -> query.get().toJson()));
    }

    Cases queryLike(String name, String other, Supplier<? extends Query<?>> query) {
        return put(name, new SameAs(other, () -> query.get().toJson()));
    }

    /** Like {@link #query}, with the JSON that a dataset gets. */
    Cases sent(String name, Supplier<? extends Query<?>> query) {
        queries.put(feature + "/" + name, query);
        return put(name, new Wire(() -> sent(query.get())));
    }

    Cases fields(String name, Supplier<FieldSet> fields) {
        return put(name, new Wire(() -> fields.get().toJson()));
    }

    Cases refused(String name, Supplier<? extends Query<?>> query) {
        queries.put(feature + "/" + name, query);
        return put(name, new Refused(() -> query.get().toJson()));
    }

    /** An extension that cannot be registered. */
    Cases unregistered(String name, Supplier<QueryExtension.Builder> extension) {
        return put(name, new Refused(() -> extension.get().register().name()));
    }

    Cases fieldsRefused(String name, Supplier<FieldSet> fields) {
        return put(name, new Refused(() -> fields.get().toJson()));
    }

    Cases doesNotCompile(String name, String reason, String code, String error) {
        return put(name, new DoesNotCompile(reason, code, error));
    }

    /** What a dataset is sent. The answer fits no query, which does not matter here. */
    private static String sent(Query<?> query) {
        FakeDataset dataset = FakeDataset.answering("0");
        assertThrows(AnswerException.class, () -> query.exec(dataset));
        return dataset.sent.get(0);
    }

    Map<String, Entry> entries() {
        return entries;
    }

    /** The queries by the id of their case, with those that are refused. */
    Map<String, Supplier<? extends Query<?>>> queries() {
        return queries;
    }

    private Cases put(String name, Entry entry) {
        String id = feature + "/" + name;
        if (entries.putIfAbsent(id, entry) != null) {
            throw new IllegalStateException("Two entries for " + id);
        }
        return this;
    }
}
