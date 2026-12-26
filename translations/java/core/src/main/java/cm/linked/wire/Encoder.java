package cm.linked.wire;

import cm.linked.Contract;
import cm.linked.Ref;
import cm.linked.TypedLiteral;
import cm.linked.shape.PropertyDefinition;
import cm.linked.shape.ShapeDefinition;
import cm.linked.wire.MutationModel.Data;
import cm.linked.wire.SelectModel.Field;
import cm.linked.wire.SelectModel.Filter;
import cm.linked.wire.SelectModel.Minus;
import cm.linked.wire.SelectModel.NodeId;
import cm.linked.wire.SelectModel.SortKey;
import cm.linked.wire.SelectModel.SubSelect;
import cm.linked.wire.SelectModel.Target;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Supplier;
import java.util.stream.Stream;

/** Writes queries as DSL-JSON. The order of the keys is part of the format. */
public final class Encoder {

    private static final Set<String> COMPARISONS = Set.of("=", "!=", ">", ">=", "<", "<=");
    private static final Set<String> COMBINATORS = Set.of("and", "or", "not");
    private static final DateTimeFormatter TO_MILLISECONDS =
            DateTimeFormatter.ofPattern("-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.ROOT);

    /** The last date of JavaScript, in seconds from 1970; the first is as far away. */
    private static final long LAST_SECOND = 8_640_000_000_000L;

    private static final ThreadLocal<Filling> FILLING = new ThreadLocal<>();

    private static final List<String> EXTREMES = List.of("min", "max");

    private Encoder() {}

    /** What was found out while contexts were filled in: the names of those without a value. */
    private static final class Filling {
        private String subject;
        private String other;
    }

    /**
     * The JSON of a query with the nodes that its contexts stand for, for a server that does not know them.
     *
     * @param json the JSON, which is not to be sent when a context has no value
     * @param noSubject the context without a value that is the node to read, or {@code null}
     * @param unresolved another context without a value, or {@code null}
     */
    public record Filled(String json, String noSubject, String unresolved) {}

    /**
     * Fills in the contexts of a query.
     *
     * @param toJson writes the query
     * @throws UnsupportedOperationException when it reads a property of a context, which has no form without the context
     */
    public static Filled filled(Supplier<String> toJson) {
        Filling filling = new Filling();
        return with(filling, () -> new Filled(toJson.get(), filling.subject, filling.other));
    }

    /** Runs the lookup of a context, which may write a query of its own: that one keeps its contexts. */
    static <T> T unfilled(Supplier<T> lookup) {
        return FILLING.get() == null ? lookup.get() : with(null, lookup);
    }

    private static <T> T with(Filling filling, Supplier<T> code) {
        Filling before = FILLING.get();
        FILLING.set(filling);
        try {
            return code.get();
        } finally {
            if (before == null) {
                FILLING.remove();
            } else {
                FILLING.set(before);
            }
        }
    }

    /** The JSON of a select. */
    public static String encode(SelectModel query) {
        return write(() -> {
            Map<String, Object> json = select(query);
            putTransaction(json, query.transactionId());
            return json;
        });
    }

    /** The JSON of a count of the nodes a select reads. */
    public static String encodeCount(SelectModel query) {
        return write(() -> aboutNodes("count", query));
    }

    /** The JSON of the question whether a select reads any node. */
    public static String encodeAsk(SelectModel query) {
        return write(() -> aboutNodes("ask", query));
    }

    /** The JSON of a grouped select. */
    public static String encode(GroupModel query) {
        return write(() -> grouped(query));
    }

    private static Map<String, Object> grouped(GroupModel query) {
        Map<String, Object> json = select(query.select());
        List<String> requires = new ArrayList<>(List.of("groupBy"));
        requires.addAll(extremes(query.select(), query.having()));
        sharedName(query.select()).ifPresent(name -> requires.add(0, "sharedNodes"));
        requires.addAll(Calls.in(query.select(), query.having()));
        json.put("op", "select");
        json.put("requires", requires);
        json.put("groupBy", query.keys());
        if (query.having() != null) {
            json.put("having", condition(query.having(), scope(query.select())));
        }
        if (!query.sort().isEmpty()) {
            json.put(
                    "groupOrderBy",
                    query.sort().stream()
                            .map(key -> object("field", key.field(), "direction", key.direction()))
                            .toList());
        }
        putTransaction(json, query.transactionId());
        return json;
    }

    /** The JSON of a create, update, upsert or delete. */
    public static String encode(MutationModel mutation) {
        return write(() -> mutation(mutation));
    }

    private static Map<String, Object> mutation(MutationModel mutation) {
        Scope scope = new Scope(mutation.node(), mutation.shape(), null);
        Map<String, Object> json = object("v", Contract.WIRE_VERSION, "op", mutation.operation());
        Set<String> extensions = Calls.in(mutation);
        if (mutation.operation().equals("create") && !extensions.isEmpty()) {
            throw new IllegalArgumentException("A create cannot call a function of the extension "
                    + String.join(", ", extensions) + ": it has no form there. Update the node when it is there.");
        }
        putExtensions(json, extensions);
        if (mutation.shape() != null) {
            json.put("shape", mutation.shape().id());
        }
        if (mutation.mode() != null) {
            json.put("mode", mutation.mode());
        }
        if (mutation.data() != null) {
            json.put("data", description(mutation.data(), scope));
        }
        if (mutation.targetId() != null) {
            json.put("targetId", nodeId(mutation.targetId(), false));
        }
        if (mutation.ids() != null) {
            json.put("ids", mutation.ids().stream().map(id -> nodeId(id, false)).toList());
        }
        if (mutation.where() != null) {
            json.put("where", condition(mutation.where(), scope));
        }
        putTransaction(json, mutation.transactionId());
        if (mutation.keepIncoming()) {
            json.put("keepIncoming", true);
        }
        return json;
    }

    /**
     * The JSON of a selection on its own, outside a query.
     *
     * @param nodes where the paths of the fields start: the node they are read of, last, and those around it
     */
    public static String encodeFields(ShapeDefinition shape, List<PropertyPath> nodes, List<Field> fields) {
        Scope outer = null;
        for (PropertyPath node : nodes.subList(0, nodes.size() - 1)) {
            outer = new Scope(node, null, outer);
        }
        Scope scope = new Scope(nodes.get(nodes.size() - 1), shape, outer);
        return write(() -> object("shape", shape.id(), "fields", fields(fields, scope)));
    }

    private static String write(Supplier<Map<String, Object>> json) {
        return Depth.guard(() -> Json.write(json.get()));
    }

    private static Scope scope(SelectModel query) {
        return new Scope(query.node(), query.shape(), null);
    }

    private static Map<String, Object> select(SelectModel query) {
        ShapeDefinition shape = query.shape();
        Scope scope = scope(query);
        Map<String, Object> json = object("v", Contract.WIRE_VERSION, "shape", shape.id());
        List<String> requires = new ArrayList<>(extremes(query, null));
        requires.addAll(Calls.in(query, null));
        sharedName(query).ifPresent(name -> requires.add("sharedNodes"));
        if (!requires.isEmpty()) {
            json.put("op", "select");
            json.put("requires", requires);
        }
        if (query.fields() != null || !query.preloads().isEmpty()) {
            List<Field> all = new ArrayList<>(query.fields() == null ? List.of() : query.fields());
            all.addAll(query.preloads());
            json.put("fields", fields(all, scope));
        }
        putIfSet(json, "limit", query.limit());
        putIfSet(json, "offset", query.offset());
        putTarget(json, query.target());
        if (query.target().one()) {
            json.put("one", true);
        }
        if (query.where() != null) {
            json.put("where", condition(query.where(), scope));
        }
        if (!query.sort().isEmpty()) {
            json.put(
                    "sortBy",
                    query.sort().stream().map(key -> sortKey(key, scope)).toList());
        }
        putMinus(json, query);
        putNullSubject(json, query.target());
        putGraphs(json, query);
        return json;
    }

    private static Map<String, Object> aboutNodes(String operation, SelectModel query) {
        Map<String, Object> json = object("v", Contract.WIRE_VERSION, "op", operation);
        putExtensions(json, Calls.inNodes(query));
        if (query.shape() != null) {
            json.put("shape", query.shape().id());
        }
        putTarget(json, query.target());
        if (query.where() != null) {
            json.put("where", condition(query.where(), scope(query)));
        }
        putMinus(json, query);
        putNullSubject(json, query.target());
        putGraphs(json, query);
        putTransaction(json, query.transactionId());
        return json;
    }

    private static void putExtensions(Map<String, Object> json, Set<String> extensions) {
        if (!extensions.isEmpty()) {
            json.put("requires", List.copyOf(extensions));
        }
    }

    private static void putTarget(Map<String, Object> json, Target target) {
        if (target.subject() != null) {
            json.put("subject", nodeId(target.subject(), true));
        }
        putIfSet(json, "subjects", target.subjects());
    }

    private static void putNullSubject(Map<String, Object> json, Target target) {
        if (target.nullSubject()) {
            json.put("nullSubject", true);
        }
    }

    private static void putGraphs(Map<String, Object> json, SelectModel query) {
        if (!query.graphs().isEmpty()) {
            json.put("graphs", query.graphs());
        }
    }

    private static void putMinus(Map<String, Object> json, SelectModel query) {
        if (!query.minus().isEmpty()) {
            json.put(
                    "minusEntries",
                    query.minus().stream()
                            .map(entry -> minus(entry, scope(query)))
                            .toList());
        }
    }

    private static void putTransaction(Map<String, Object> json, String transactionId) {
        putIfSet(json, "txId", transactionId);
    }

    private static void putIfSet(Map<String, Object> json, String key, Object value) {
        if (value != null) {
            json.put(key, value);
        }
    }

    private static Object nodeId(NodeId id, boolean subject) {
        if (!id.context()) {
            return id.value();
        }
        return FILLING.get() == null ? object("@ctx", id.value()) : filledIn(id.value(), id.lookup(), subject);
    }

    /** The IRI that a context stands for. Without one, what is written is not sent. */
    private static String filledIn(String context, Supplier<Ref> value, boolean subject) {
        Ref node = ContextValues.lookUp(value);
        if (node != null) {
            return node.id();
        }
        Filling filling = FILLING.get();
        if (subject) {
            filling.subject = context;
        } else if (filling.other == null) {
            filling.other = context;
        }
        return "";
    }

    private static Map<String, Object> minus(Minus entry, Scope scope) {
        if (entry instanceof Minus.OfShape of) {
            return object("shapeId", of.shape().id());
        } else if (entry instanceof Minus.Matching matching) {
            return object("where", condition(matching.condition(), scope));
        }
        List<List<String>> paths = ((Minus.Having) entry)
                .paths().stream()
                        .map(path -> checked(path, scope).segments().stream()
                                .map(PropertyDefinition::id)
                                .toList())
                        .toList();
        return object("propertyPaths", paths);
    }

    /** A path that must be one of the node itself. */
    private static PropertyPath checked(PropertyPath path, Scope scope) {
        scope.labels(path);
        return path;
    }

    private static List<Object> fields(List<Field> fields, Scope scope) {
        return fields.stream().map(field -> field(field, scope)).toList();
    }

    private static Object field(Field field, Scope scope) {
        if (field.value() != null) {
            Map<String, Object> json = object("value", value(field.value(), scope));
            putIfSet(json, "customKey", field.name());
            return json;
        }
        String path = scope.labels(field.path());
        Map<String, Object> options = new LinkedHashMap<>();
        SubSelect selection = field.selection();
        if (selection != null) {
            PropertyDefinition last = field.path().last();
            ShapeDefinition declared = last == null ? null : last.valueShape();
            // An empty selection is the bare relation: a cast goes with the fields.
            boolean bare = selection.fields().isEmpty() && !selection.preload();
            if (!bare
                    && (declared == null
                            || !declared.id().equals(selection.shape().id()))) {
                options.put("shape", selection.shape().id());
            }
        }
        if (field.count()) {
            options.put("aggregation", "count");
        }
        putIfSet(options, "customKey", field.name());
        putIfSet(options, "sharedAs", field.shared());
        if (field.filter() != null) {
            putFilter(options, field.filter(), scope);
        }
        if (selection != null) {
            putIfSet(options, "limit", selection.limit());
            putIfSet(options, "offset", selection.offset());
            if (!selection.sort().isEmpty()) {
                options.put(
                        "orderBy",
                        selection.sort().stream()
                                .map(key -> object(key.path().last().label(), key.direction()))
                                .toList());
            }
            if (!selection.fields().isEmpty() || selection.preload()) {
                options.put("fields", fields(selection.fields(), scope.inner(selection.node(), selection.shape())));
            }
        }
        if (options.isEmpty()) {
            return path;
        }
        boolean onlyFields = options.size() == 1 && options.containsKey("fields");
        return object(path, onlyFields ? options.get("fields") : options);
    }

    private static void putFilter(Map<String, Object> options, Filter filter, Scope scope) {
        Scope member = scope.inner(filter.member(), filter.scope() == null ? scope.shape() : filter.scope());
        options.put("where", condition(filter.condition(), member));
        options.put("whereIndex", filter.segment());
    }

    private static Object sortKey(SortKey key, Scope scope) {
        if (key.value() != null) {
            return object("value", value(key.value(), scope), "direction", key.direction());
        }
        String path = scope.labels(key.path());
        if (key.filter() == null) {
            return object(path, key.direction());
        }
        Map<String, Object> options = object("direction", key.direction());
        putFilter(options, key.filter(), scope);
        return object(path, options);
    }

    /**
     * An expression as a value.
     *
     * @param scope the node that paths start from
     */
    private static Object value(Term term, Scope scope) {
        if (term instanceof Term.Value plain) {
            if (plain.value() instanceof TypedLiteral literal) {
                return object("@value", literal.text(), "@type", literal.datatype());
            }
            return plain.value() instanceof Instant instant ? object("@date", date(instant)) : plain.value();
        } else if (term instanceof Term.Node node) {
            return object("@id", node.id());
        } else if (term instanceof Term.Context context) {
            if (FILLING.get() != null) {
                if (context.property() != null) {
                    throw new UnsupportedOperationException(
                            "This query reads \"" + context.property().label()
                                    + "\" of the query context \"" + context.name()
                                    + "\", which a data server cannot do: its contexts are its own. Read the value first and "
                                    + "use it in the query.");
                }
                return object("@id", filledIn(context.name(), context.value(), false));
            }
            Map<String, Object> json = object("@ctx", context.name());
            if (context.property() != null) {
                json.put("@path", scope.labels(PropertyPath.SELF.then(context.property())));
            }
            return json;
        } else if (term instanceof Term.Path path) {
            return object("@path", scope.labels(path.path()));
        } else if (term instanceof Term.Binary binary) {
            return List.of(binary.operator(), value(binary.left(), scope), value(binary.right(), scope));
        } else if (term instanceof Term.In in) {
            List<Object> json = new ArrayList<>(List.of(in.negated() ? "not-in" : "in", value(in.value(), scope)));
            in.members().forEach(member -> json.add(value(member, scope)));
            return json;
        } else if (term instanceof Term.Not not) {
            return List.of("not", value(not.condition(), scope));
        } else if (term instanceof Term.Call call) {
            List<Object> json = new ArrayList<>(List.of(call.name()));
            call.arguments().forEach(argument -> json.add(value(argument, scope)));
            return json;
        } else if (term instanceof Term.Aggregate aggregate) {
            return List.of(aggregate.name(), value(aggregate.argument(), scope));
        }
        throw new IllegalArgumentException("A condition on the members of a set is no value: use it in where.");
    }

    /** An expression as a condition: an object where the format has one, otherwise the form of a value. */
    private static Object condition(Term term, Scope scope) {
        if (term instanceof Term.Binary binary) {
            return binary(binary, scope);
        } else if (term instanceof Term.Not not) {
            return isBare(not.condition()) ? value(not, scope) : object("not", condition(not.condition(), scope));
        } else if (term instanceof Term.In in && in.value() instanceof Term.Path path) {
            List<Object> members =
                    in.members().stream().map(member -> value(member, scope)).toList();
            return object(scope.labels(path.path()), object(in.negated() ? "notOneOf" : "oneOf", members));
        } else if (term instanceof Term.Quantifier quantifier) {
            return quantifier(quantifier, scope);
        } else if (isBare(term)) {
            return List.of("and", value(term, scope));
        } else if (term instanceof Term.Chain chain) {
            return object(chain.operator(), List.of(condition(chain.left(), scope), condition(chain.right(), scope)));
        }
        return value(term, scope);
    }

    /** Whether a term is a value alone. A condition with one takes the form of a value, as an object needs a comparison. */
    private static boolean isBare(Term term) {
        return term instanceof Term.Path || term instanceof Term.Context || term instanceof Term.Value;
    }

    private static Object binary(Term.Binary binary, Scope scope) {
        String operator = binary.operator();
        if (operator.equals("and") || operator.equals("or")) {
            if (isBare(binary.left()) || isBare(binary.right())) {
                return value(binary, scope);
            }
            Object left = condition(binary.left(), scope);
            Object right = condition(binary.right(), scope);
            Map<String, Object> merged = operator.equals("and") ? merge(left, right) : null;
            return merged != null ? merged : object(operator, List.of(left, right));
        }
        if (COMPARISONS.contains(operator) && binary.left() instanceof Term.Path path) {
            Object right = value(binary.right(), scope);
            return object(scope.labels(path.path()), operator.equals("=") ? right : object(operator, right));
        }
        return value(binary, scope);
    }

    /** Two conditions of one key each as one object, when their keys differ and are no combinators. */
    private static Map<String, Object> merge(Object left, Object right) {
        Map<String, Object> merged = new LinkedHashMap<>();
        for (Object part : List.of(left, right)) {
            if (!(part instanceof Map<?, ?> map) || map.size() != 1) {
                return null;
            }
            for (Map.Entry<?, ?> entry : map.entrySet()) {
                String key = (String) entry.getKey();
                if (COMBINATORS.contains(key) || merged.containsKey(key)) {
                    return null;
                }
                merged.put(key, entry.getValue());
            }
        }
        return merged;
    }

    private static Object quantifier(Term.Quantifier quantifier, Scope scope) {
        Term predicate = quantifier.predicate();
        String kind = quantifier.negated() ? "none" : "some";
        if (quantifier.negated() && predicate instanceof Term.Not not) {
            kind = "every";
            predicate = not.condition();
        }
        String cast =
                quantifier.castTo() == null ? "" : ".as(" + quantifier.castTo().name() + ")";
        String key = scope.labels(quantifier.path()) + cast + "." + kind;
        return object(key, condition(predicate, scope.inner(quantifier.member(), quantifier.memberShape())));
    }

    private static Object data(Data data, Scope scope) {
        if (data instanceof Data.Single single) {
            return value(single.term(), scope);
        } else if (data instanceof Data.Description description) {
            return description(description, scope);
        } else if (data instanceof Data.Items items) {
            return object(
                    "@list",
                    items.items().stream().map(item -> data(item, scope)).toList());
        } else if (data instanceof Data.Change change) {
            Map<String, Object> json = new LinkedHashMap<>();
            if (change.added() != null) {
                json.put(
                        "@add",
                        change.added().stream().map(item -> data(item, scope)).toList());
            }
            if (change.removed() != null) {
                json.put("@remove", change.removed().stream().map(Supplier::get).toList());
            }
            return json;
        }
        return object("@unset", true);
    }

    /**
     * A described node. The last value is not nested in the program, only in the JSON, so that a list spelled out cell by
     * cell can have any length.
     *
     * @param scope the present node, which expressions compute from
     */
    private static Map<String, Object> description(Data.Description described, Scope scope) {
        Map<String, Object> first = new LinkedHashMap<>();
        Map<String, Object> json = first;
        Data.Description next = described;
        while (next != null) {
            Data.Description description = next;
            next = null;
            putIfSet(json, "__id", description.id());
            if (description.shape() != null) {
                json.put("__shape", description.shape().id());
            }
            Map<String, Object> last = null;
            int left = description.properties().size();
            for (Map.Entry<String, Data> property : description.properties().entrySet()) {
                left--;
                if (left == 0 && property.getValue() instanceof Data.Description nested) {
                    last = new LinkedHashMap<>();
                    json.put(property.getKey(), last);
                    next = nested;
                } else {
                    json.put(property.getKey(), data(property.getValue(), scope));
                }
            }
            json = last;
        }
        return first;
    }

    /**
     * Which of {@code min} and {@code max} a query computes, in its fields or its condition. Sorting, filters and
     * preloads do not count.
     */
    public static List<String> extremes(SelectModel query, Term having) {
        Set<String> found = new HashSet<>();
        if (query.fields() != null) {
            collectExtremes(query.fields(), found);
        }
        collectExtremes(query.where(), found);
        collectExtremes(having, found);
        return EXTREMES.stream().filter(found::contains).toList();
    }

    /** A name that paths of a select share, wherever it is. */
    public static Optional<String> sharedName(SelectModel query) {
        return Stream.concat(Stream.ofNullable(query.fields()).flatMap(List::stream), query.preloads().stream())
                .flatMap(Encoder::sharedNames)
                .findFirst();
    }

    private static Stream<String> sharedNames(Field field) {
        Stream<String> inner = field.selection() == null
                ? Stream.empty()
                : field.selection().fields().stream().flatMap(Encoder::sharedNames);
        return Stream.concat(Stream.ofNullable(field.shared()), inner);
    }

    private static void collectExtremes(List<Field> fields, Set<String> found) {
        for (Field field : fields) {
            collectExtremes(field.value(), found);
            if (field.selection() != null && !field.selection().preload()) {
                collectExtremes(field.selection().fields(), found);
            }
        }
    }

    private static void collectExtremes(Term term, Set<String> found) {
        if (term instanceof Term.Aggregate aggregate) {
            if (EXTREMES.contains(aggregate.name())) {
                found.add(aggregate.name());
            }
            collectExtremes(aggregate.argument(), found);
        } else if (term instanceof Term.Binary binary) {
            collectExtremes(binary.left(), found);
            collectExtremes(binary.right(), found);
        } else if (term instanceof Term.In in) {
            collectExtremes(in.value(), found);
            in.members().forEach(member -> collectExtremes(member, found));
        } else if (term instanceof Term.Not not) {
            collectExtremes(not.condition(), found);
        } else if (term instanceof Term.Call call) {
            call.arguments().forEach(argument -> collectExtremes(argument, found));
        } else if (term instanceof Term.Quantifier quantifier) {
            collectExtremes(quantifier.predicate(), found);
        } else if (term instanceof Term.Chain chain) {
            collectExtremes(chain.left(), found);
            collectExtremes(chain.right(), found);
        }
    }

    /** A date as it is written, always in UTC and with milliseconds. */
    public static String date(Instant instant) {
        checkDate(instant);
        var utc = instant.truncatedTo(ChronoUnit.MILLIS).atOffset(ZoneOffset.UTC);
        int year = utc.getYear();
        String digits = year >= 0 && year <= 9999
                ? String.format(Locale.ROOT, "%04d", year)
                : (year < 0 ? "-" : "+") + String.format(Locale.ROOT, "%06d", Math.abs(year));
        return digits + TO_MILLISECONDS.format(utc);
    }

    /**
     * Refuses a date that JavaScript does not have.
     *
     * @throws IllegalArgumentException when the date is more than 100 million days from 1970
     */
    public static Instant checkDate(Instant instant) {
        if (Math.abs(instant.getEpochSecond()) > LAST_SECOND
                || (instant.getEpochSecond() == LAST_SECOND && instant.getNano() >= 1_000_000)) {
            throw new IllegalArgumentException(instant
                    + " cannot be written: dates go from -271821-04-20 to +275760-09-13, as they do in JavaScript.");
        }
        return instant;
    }

    private static Map<String, Object> object(Object... keysAndValues) {
        Map<String, Object> json = new LinkedHashMap<>();
        for (int i = 0; i < keysAndValues.length; i += 2) {
            json.put((String) keysAndValues[i], keysAndValues[i + 1]);
        }
        return json;
    }
}
