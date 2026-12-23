package cm.linked.wire;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * A read of triples, or of which terms occur in them when one position holds a list.
 *
 * @param subject the subject, or {@code null} for any
 * @param predicate the predicate, or {@code null} for any
 * @param object the object, or {@code null} for any
 * @param predicates the predicates that are asked about, or {@code null}
 * @param objects the objects that are asked about, or {@code null}
 * @param graphs the graphs to read, or {@code null} for all
 * @param limit the greatest number of triples, or {@code null}
 * @param recordClass the class of the record of the one graph that is read, or {@code null}
 */
public record TriplesModel(
        String subject,
        String predicate,
        String object,
        List<String> predicates,
        List<String> objects,
        List<String> graphs,
        Integer limit,
        String recordClass) {

    /** A read of nothing yet. */
    public static final TriplesModel EMPTY = new TriplesModel(null, null, null, null, null, null, null, null);

    /** A copy with another subject. */
    public TriplesModel withSubject(String value) {
        return new TriplesModel(value, predicate, object, predicates, objects, graphs, limit, recordClass);
    }

    /** A copy with another predicate. */
    public TriplesModel withPredicate(String value) {
        return new TriplesModel(subject, value, object, predicates, objects, graphs, limit, recordClass);
    }

    /** A copy with another object. */
    public TriplesModel withObject(String value) {
        return new TriplesModel(subject, predicate, value, predicates, objects, graphs, limit, recordClass);
    }

    /** A copy that asks about predicates. */
    public TriplesModel withPredicates(List<String> values) {
        return new TriplesModel(subject, predicate, object, values, objects, graphs, limit, recordClass);
    }

    /** A copy that asks about objects. */
    public TriplesModel withObjects(List<String> values) {
        return new TriplesModel(subject, predicate, object, predicates, values, graphs, limit, recordClass);
    }

    /** A copy with other graphs. */
    public TriplesModel withGraphs(List<String> values) {
        return new TriplesModel(subject, predicate, object, predicates, objects, values, limit, recordClass);
    }

    /** A copy with another limit. */
    public TriplesModel withLimit(Integer value) {
        return new TriplesModel(subject, predicate, object, predicates, objects, graphs, value, recordClass);
    }

    /** A copy with another record class. */
    public TriplesModel withRecordClass(String value) {
        return new TriplesModel(subject, predicate, object, predicates, objects, graphs, limit, value);
    }

    /**
     * The read as JSON.
     *
     * @throws IllegalStateException when it would read every triple there is, or none can be left open
     */
    public String toJson() {
        boolean terms = predicates != null || objects != null;
        boolean hasPredicate = predicate != null || predicates != null;
        boolean hasObject = object != null || objects != null;
        if (subject == null && graphs == null && !hasObject) {
            throw new IllegalStateException("A read of predicates needs a node or graphs: add from(…).");
        }
        if (subject != null && hasPredicate && hasObject) {
            throw new IllegalStateException(
                    "The subject, the predicate and the object are all given, so there is nothing to read.");
        }
        Map<String, Object> json = new LinkedHashMap<>();
        json.put("kind", terms ? "triples_terms" : "triples");
        put(json, "subject", subject);
        put(json, "predicate", predicate);
        put(json, "object", object);
        put(json, "predicates", predicates);
        put(json, "objects", objects);
        put(json, "graphs", graphs);
        put(json, "limit", limit);
        put(json, "recordClass", recordClass);
        return Json.write(json);
    }

    private static void put(Map<String, Object> json, String key, Object value) {
        if (value != null) {
            json.put(key, value);
        }
    }
}
