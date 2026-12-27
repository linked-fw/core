package cm.linked.query;

import cm.linked.Iri;
import cm.linked.TypedLiteral;
import cm.linked.storage.QueryFeature;
import cm.linked.wire.Term;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.ServiceLoader;
import java.util.Set;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/**
 * Functions, aggregates and types of values that a package adds to queries. The package offers them as static methods
 * that take a path or an expression:
 *
 * <pre>{@code
 * public final class Geo {
 *     private static final QueryExtension GEO = QueryExtension.named("geo")
 *             .function("distance", GEOF + "distance", METRE)
 *             .aggregate("union", GEOF + "aggUnion")
 *             .value(Point.class, WKT, Point::parse)
 *             .register();
 *
 *     public static NumberExpression distance(TypedExpression<Point> from, Point to) {
 *         return GEO.call("distance", from, to).asNumber();
 *     }
 * }
 *
 * Place_.select(p -> p.name).where(p -> Geo.distance(p.location, home).lt(1000))
 * }</pre>
 *
 * <p>A dataset is sent such a query when it names the extension in {@link cm.linked.storage.Dataset#supports}: {@code new
 * QueryFeature("geo")}. Only the store knows the IRIs of the functions; they are not in the JSON.
 */
public final class QueryExtension {

    private static final Pattern NAME = Pattern.compile("[a-z][A-Za-z0-9]*");
    private static final Pattern MEMBER = Pattern.compile("[A-Za-z][A-Za-z0-9]*");

    /** The names of what the library itself asks of a dataset. */
    private static final Set<QueryFeature> CORE = Set.of(
            QueryFeature.GROUP_BY,
            QueryFeature.MIN,
            QueryFeature.MAX,
            QueryFeature.SHARED_NODES,
            QueryFeature.SHAPELESS_DELETE,
            QueryFeature.TRIPLES_PATTERN,
            QueryFeature.ASK,
            QueryFeature.TRIPLES,
            QueryFeature.TRIPLES_TERMS,
            QueryFeature.TRANSACTIONS);

    private static final Object REGISTRATION = new Object();

    /** Replaced as a whole, as every literal of an answer looks here. */
    private static volatile List<QueryExtension> registered = List.of();

    /** Held while extensions are found, and never by {@link Builder#register}, which their classes call when they load. */
    private static final Object DISCOVERY = new Object();

    private static volatile boolean discovered;

    private final String name;
    private final Map<String, StoreFunction> functions;
    private final Map<String, StoreFunction> aggregates;
    private final List<ValueType<?>> values;

    private QueryExtension(Builder builder) {
        this.name = builder.name;
        this.functions = Collections.unmodifiableMap(new LinkedHashMap<>(builder.functions));
        this.aggregates = Collections.unmodifiableMap(new LinkedHashMap<>(builder.aggregates));
        this.values = List.copyOf(builder.values);
    }

    /**
     * How a store calls a function.
     *
     * @param iri the IRI of the function
     * @param trailing IRIs that are given after the arguments of the query, such as a unit
     */
    public record StoreFunction(String iri, List<String> trailing) {

        /** Copies the list. */
        public StoreFunction {
            trailing = List.copyOf(trailing);
        }
    }

    /** A type of literals. The equality is the function that compares them, or {@code null}. */
    private record ValueType<T extends TypedLiteral>(
            Class<T> type, String datatype, Function<String, ? extends T> parse, String equality) {}

    /** An extension with this name: a lower-case letter, and then letters and digits. */
    public static Builder named(String name) {
        if (!NAME.matcher(Checks.given(name, "The name of an extension")).matches()) {
            throw new IllegalArgumentException(
                    "The name of an extension has letters and digits, a lower-case letter first; got \"" + name
                            + "\".");
        } else if (CORE.contains(new QueryFeature(name))) {
            throw new IllegalArgumentException(
                    "\"" + name + "\" is what a query of the library itself can need. Name the extension otherwise.");
        }
        return new Builder(name);
    }

    /** The extensions of the application: those that are found, and those that are registered by hand. */
    public static List<QueryExtension> registered() {
        if (!discovered) {
            synchronized (DISCOVERY) {
                if (!discovered) {
                    discover(QueryExtension.class.getClassLoader());
                    ClassLoader application = Thread.currentThread().getContextClassLoader();
                    if (application != null && application != QueryExtension.class.getClassLoader()) {
                        discover(application);
                    }
                    discovered = true;
                }
            }
        }
        return registered;
    }

    private static void discover(ClassLoader loader) {
        for (QueryExtensionProvider provider : ServiceLoader.load(QueryExtensionProvider.class, loader)) {
            provider.extension();
        }
    }

    /** Its name, which is also the {@link #feature} that a dataset must support. */
    public String name() {
        return name;
    }

    /** What a dataset names in {@code supports} when its store has these functions. */
    public QueryFeature feature() {
        return new QueryFeature(name);
    }

    /** The functions by name, for a dataset that calls a store. */
    public Map<String, StoreFunction> functions() {
        return functions;
    }

    /** The aggregates by name, for a dataset that calls a store. */
    public Map<String, StoreFunction> aggregates() {
        return aggregates;
    }

    /**
     * A call of a function. Say what it gives: {@code call(…).asNumber()}, {@code asBoolean()} for a condition, or {@code
     * asLiteral(Point.class)}.
     *
     * @param function the name of the function
     * @param first one value; a set has one answer for each of its members, so it is none
     * @param more values, node references and operands
     */
    public AnyExpression call(String function, Expression first, Object... more) {
        check(function, functions, "function");
        List<Term> arguments = new ArrayList<>();
        arguments.add(Terms.of(Checks.given(first, "The first argument")));
        Stream.of(Checks.given(more, "The arguments")).map(Terms::of).forEach(arguments::add);
        return new AnyExpression(new Term.Call(name + "." + function, arguments));
    }

    /**
     * An aggregate: one value of all that a set holds, or that a group has.
     *
     * @param aggregate the name of the aggregate
     * @param values a path or an expression
     */
    public AnyExpression aggregate(String aggregate, Operand<?> values) {
        check(aggregate, aggregates, "aggregate");
        return new AnyExpression(
                new Term.Aggregate(name + "." + aggregate, Terms.of(Checks.given(values, "The values"))));
    }

    private void check(String function, Map<String, StoreFunction> known, String kind) {
        if (!known.containsKey(function)) {
            throw new IllegalArgumentException("The extension " + name + " has no " + kind + " \"" + function
                    + "\". It has: " + String.join(", ", known.keySet()) + ".");
        }
    }

    @Override
    public String toString() {
        return name;
    }

    /** The function that compares values of a datatype, as a call; {@code null} when that is no function of its own. */
    static String equality(String datatype) {
        return registered().stream()
                .flatMap(extension -> extension.values.stream()
                        .filter(value -> value.datatype.equals(datatype) && value.equality != null)
                        .map(value -> extension.name + "." + value.equality))
                .findFirst()
                .orElse(null);
    }

    /** The function that compares values of a type, as a call; {@code null} when that is no function of its own. */
    static String equality(Class<?> type) {
        return registered().stream()
                .flatMap(extension -> extension.values.stream())
                .filter(value -> value.type == type)
                .findFirst()
                .map(value -> equality(value.datatype))
                .orElse(null);
    }

    /** The value of a literal in an answer: as the type of its datatype, or only its text and datatype without one. */
    static TypedLiteral literal(String text, String datatype) {
        TypedLiteral plain = TypedLiteral.of(text, datatype);
        for (QueryExtension extension : registered()) {
            for (ValueType<?> value : extension.values) {
                if (value.datatype.equals(datatype)) {
                    try {
                        TypedLiteral read = value.type.cast(value.parse.apply(text));
                        return read == null ? plain : read;
                    } catch (RuntimeException malformed) {
                        // One value that is wrong in the store does not fail the whole read.
                        return plain;
                    }
                }
            }
        }
        return plain;
    }

    /** Describes an extension. */
    public static final class Builder {

        private final String name;
        private final Map<String, StoreFunction> functions = new LinkedHashMap<>();
        private final Map<String, StoreFunction> aggregates = new LinkedHashMap<>();
        private final List<ValueType<?>> values = new ArrayList<>();

        private Builder(String name) {
            this.name = name;
        }

        /**
         * A function.
         *
         * @param function its name, in {@link QueryExtension#call}
         * @param iri its IRI in the store
         * @param trailing IRIs that the store gets after the arguments, such as a unit
         */
        public Builder function(String function, String iri, String... trailing) {
            add(functions, function, new StoreFunction(iri, Checks.each("The trailing IRIs", trailing)));
            return this;
        }

        /**
         * An aggregate.
         *
         * @param aggregate its name, in {@link QueryExtension#aggregate}
         * @param iri its IRI in the store
         */
        public Builder aggregate(String aggregate, String iri) {
            add(aggregates, aggregate, new StoreFunction(iri, List.of()));
            return this;
        }

        /**
         * A type for the literals of a datatype. A property of a shape can have this type, and an answer holds it.
         *
         * @param parse makes a value of the text; when it throws, the answer has a plain {@link TypedLiteral}
         */
        public <T extends TypedLiteral> Builder value(
                Class<T> type, String datatype, Function<String, ? extends T> parse) {
            return value(type, datatype, parse, null);
        }

        /**
         * A type for the literals of a datatype, with a function of this extension that says whether two are equal:
         * {@code eq} of a property calls it.
         *
         * @param equality the name of the function
         */
        public <T extends TypedLiteral> Builder value(
                Class<T> type, String datatype, Function<String, ? extends T> parse, String equality) {
            checkIri(name, datatype);
            values.add(new ValueType<>(
                    Checks.given(type, "The type"), datatype, Checks.given(parse, "What reads the text"), equality));
            return this;
        }

        /**
         * Makes the extension and registers it. One with the same name takes its place.
         *
         * @throws IllegalArgumentException when a datatype belongs to another extension
         */
        public QueryExtension register() {
            QueryExtension extension = new QueryExtension(this);
            for (ValueType<?> value : values) {
                if (value.equality != null) {
                    extension.check(value.equality, functions, "function");
                }
            }
            synchronized (REGISTRATION) {
                List<QueryExtension> all = new ArrayList<>(registered);
                all.removeIf(other -> other.name.equals(name));
                Map<String, String> owners = new HashMap<>();
                all.forEach(other -> other.values.forEach(value -> owners.put(value.datatype, other.name)));
                for (ValueType<?> value : values) {
                    String owner = owners.put(value.datatype, name);
                    if (owner != null) {
                        throw new IllegalArgumentException("The datatype " + value.datatype
                                + " cannot be one of the extension " + name + ": the extension " + owner + " has it.");
                    }
                }
                all.add(extension);
                registered = List.copyOf(all);
            }
            return extension;
        }

        private void add(Map<String, StoreFunction> known, String function, StoreFunction called) {
            if (!MEMBER.matcher(Checks.given(function, "The name of a function"))
                    .matches()) {
                throw new IllegalArgumentException("A function of the extension " + name
                        + " has letters and digits in its name, a letter first; got \"" + function + "\".");
            } else if (functions.containsKey(function) || aggregates.containsKey(function)) {
                throw new IllegalArgumentException("The extension " + name
                        + " has two functions or aggregates with the name \"" + function + "\".");
            }
            checkIri(name + "." + function, called.iri);
            called.trailing.forEach(iri -> checkIri(name + "." + function, iri));
            known.put(function, called);
        }

        private static void checkIri(String of, String iri) {
            if (iri == null || !Iri.isAbsolute(iri) || !Iri.isSafe(iri)) {
                throw new IllegalArgumentException("Needed for " + of + " is a full IRI; got \"" + iri + "\".");
            }
        }
    }
}
