package cm.linked.shape;

import cm.linked.Ref;
import cm.linked.wire.JsonReader;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Consumer;
import java.util.function.Function;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Reads the metadata of shapes. It comes from outside, so everything is checked, and what is not known is refused: a
 * restriction that is skipped would not be kept.
 */
final class ShapeJson {

    /** More shapes than anything extends one after another, and few enough to follow. */
    private static final int LONGEST_CHAIN = 100;

    private static final Pattern SHAPE_IRI = Pattern.compile("(.*/)shape/([^/]+)/[^/]+");

    private final ShapeCatalog catalog;
    private final Map<String, Fields> given = new LinkedHashMap<>();
    private final Map<String, ShapeDefinition> made = new LinkedHashMap<>();
    private Map<String, ShapeDefinition> builtIn;

    ShapeJson(ShapeCatalog catalog) {
        this.catalog = catalog;
    }

    Map<String, ShapeDefinition> read(String json, Map<String, ShapeDefinition> library) {
        builtIn = library;
        if (!(JsonReader.read(json) instanceof List<?> list)) {
            throw new IllegalArgumentException("The shapes of a catalog are a list.");
        }
        for (Object item : list) {
            Fields shape = new Fields("a shape of the catalog", item);
            String iri = shape.required("id", shape::text);
            if (!library.containsKey(iri)) {
                given.put(iri, new Fields(iri, item));
            }
        }
        given.keySet().forEach(iri -> shape(iri, 0));
        // Relations are looked up last, as shapes can lead to each other.
        for (ShapeDefinition shape : made.values()) {
            shape.properties().forEach(PropertyDefinition::valueShape);
        }
        made.values().forEach(PropertyRules::warnOfWidening);
        Map<String, ShapeDefinition> inOrder = new LinkedHashMap<>();
        given.keySet().forEach(iri -> inOrder.put(iri, made.get(iri)));
        return inOrder;
    }

    private ShapeDefinition find(String iri, String by) {
        ShapeDefinition found = builtIn.containsKey(iri) ? builtIn.get(iri) : made.get(iri);
        if (found == null) {
            throw new IllegalArgumentException(
                    by + " needs the shape " + iri + ", which is not in the catalog '" + catalog.name() + "'.");
        }
        return found;
    }

    private ShapeDefinition shape(String iri, int depth) {
        ShapeDefinition known = made.get(iri);
        if (known != null) {
            return known;
        } else if (depth > LONGEST_CHAIN) {
            throw new IllegalArgumentException("The shape " + iri + " extends itself, or too many others.");
        }
        Fields fields = given.get(iri);
        fields.text("id");
        String label = fields.text("label");
        ShapeDefinition.Builder shape = ShapeDefinition.builder(
                        packageOf(iri), label == null ? iri.substring(iri.lastIndexOf('/') + 1) : label)
                .fromCatalog(catalog, iri);
        String parent = fields.ref("extends");
        if (parent != null && given.containsKey(parent)) {
            shape(parent, depth + 1);
        }
        shape.parent(parent == null ? Shape_.SHAPE.definition() : find(parent, iri));
        fields.with("targetClass", fields::ref, shape::targetClass);
        fields.with("description", fields::text, shape::description);
        if (fields.flag("dependent")) {
            shape.dependent();
        }
        if (fields.flag("sharedTargetClass")) {
            shape.sharedTargetClass();
        }
        fields.with("closed", fields::bool, shape::closed);
        fields.with("ignoredProperties", fields::refs, shape::ignoredProperties);
        fields.with("name", fields::text, shape::displayName);
        fields.with("targetSubjectsOf", fields::refs, shape::targetSubjectsOf);
        fields.with("deactivated", fields::bool, shape::deactivated);
        fields.with("message", fields::texts, shape::message);
        fields.with("severity", fields::ref, shape::severity);
        fields.with("andShapes", fields::refs, shape::andShapes);
        fields.with("xoneShapes", fields::refs, shape::xoneShapes);
        fields.with("notShape", fields::ref, shape::notShape);
        for (Object property : fields.list("propertyShapes")) {
            shape.property(property(iri, property));
        }
        fields.checkAllRead();
        ShapeDefinition built = shape.build();
        made.put(iri, built);
        return built;
    }

    private PropertyDefinition.Builder property(String shape, Object item) {
        Fields start = new Fields("a property of " + shape, item);
        String label = start.required("label", start::text);
        Fields fields = new Fields("'" + label + "' of " + shape, item);
        fields.text("label");
        PropertyDefinition.Builder property = PropertyDefinition.untyped(label);
        fields.with("id", fields::text, property::id);
        property.path = path(fields, fields.required("path", fields::value));
        property.nodeKind = nodeKind(fields, "nodeKind");
        property.listMemberKind = nodeKind(fields, "listMemberKind");
        fields.with("datatype", fields::ref, property::datatype);
        fields.with("minCount", fields::count, property::minCount);
        fields.with("maxCount", fields::count, property::maxCount);
        fields.with("class", fields::ref, property::valueClass);
        String valueShape = fields.ref("valueShape");
        if (valueShape != null) {
            property.valueShape(() -> find(valueShape, "'" + label + "' of " + shape));
        }
        property.contains = fields.flag("contains");
        property.list = fields.flag("list");
        String flags = fields.text("patternFlags");
        fields.with("pattern", fields::text, pattern -> property.pattern(pattern, flags == null ? "" : flags));
        fields.with("minLength", fields::count, property::minLength);
        fields.with("maxLength", fields::count, property::maxLength);
        fields.with("minInclusive", fields::number, property::minInclusive);
        fields.with("maxInclusive", fields::number, property::maxInclusive);
        fields.with("minExclusive", fields::number, property::minExclusive);
        fields.with("maxExclusive", fields::number, property::maxExclusive);
        if (fields.has("in")) {
            property.in(fields.list("in").stream().map(fields::plain).toArray());
        }
        fields.with("hasValueConstraint", key -> fields.plain(fields.value(key)), property::hasValue);
        fields.with("defaultValue", key -> fields.plain(fields.value(key)), property::defaultValue);
        fields.with("equalsConstraint", fields::ref, property::equalTo);
        fields.with("disjoint", fields::ref, property::disjoint);
        fields.with("lessThan", fields::ref, property::lessThan);
        fields.with("lessThanOrEquals", fields::ref, property::lessThanOrEquals);
        fields.with("uniqueLang", fields::bool, property::uniqueLang);
        fields.with("languageIn", fields::texts, property::languageIn);
        fields.with("flags", fields::text, property::flags);
        fields.with("message", fields::texts, property::message);
        fields.with("severity", fields::ref, property::severity);
        fields.with("qualifiedMinCount", fields::count, property::qualifiedMinCount);
        fields.with("properties", fields::refs, property::valueProperties);
        fields.with("sortBy", key -> path(fields, fields.value(key)).toString(), property::sortBy);
        fields.with("name", fields::text, property::name);
        fields.with("description", fields::text, property::description);
        fields.with("order", fields::number, property::order);
        fields.with("group", fields::ref, property::group);
        fields.with("displayRank", fields::number, property::displayRank);
        fields.with("displayHidden", fields::bool, property::displayHidden);
        fields.with("deactivated", fields::bool, property::deactivated);
        fields.checkAllRead();
        return property;
    }

    private static NodeKind nodeKind(Fields fields, String key) {
        String iri = fields.ref(key);
        for (NodeKind kind : NodeKind.values()) {
            if (kind.iri().equals(iri)) {
                return kind;
            }
        }
        if (iri != null) {
            throw fields.error(key, "is no kind of node");
        }
        return null;
    }

    private static PathExpression path(Fields fields, Object path) {
        if (path instanceof String iri) {
            return PathExpression.parse(iri);
        }
        if (path instanceof Map<?, ?> map && map.size() == 1) {
            Object inner = map.values().iterator().next();
            Function<List<?>, List<PathExpression>> all =
                    list -> list.stream().map(one -> path(fields, one)).toList();
            String kind = String.valueOf(map.keySet().iterator().next());
            if (kind.equals("id") && inner instanceof String iri) {
                return new PathExpression.Step(iri, true);
            } else if (inner instanceof List<?> list && !list.isEmpty()) {
                switch (kind) {
                    case "seq":
                        return new PathExpression.Sequence(all.apply(list));
                    case "alt":
                        return new PathExpression.Alternative(all.apply(list));
                    case "negatedPropertySet":
                        return new PathExpression.Negated(all.apply(list));
                    default:
                        break;
                }
            } else {
                switch (kind) {
                    case "inv":
                        return new PathExpression.Inverse(path(fields, inner));
                    case "zeroOrMore":
                        return new PathExpression.ZeroOrMore(path(fields, inner));
                    case "oneOrMore":
                        return new PathExpression.OneOrMore(path(fields, inner));
                    case "zeroOrOne":
                        return new PathExpression.ZeroOrOne(path(fields, inner));
                    default:
                        break;
                }
            }
        }
        throw fields.error("path", "is no property path");
    }

    /** The package a shape says it belongs to by its IRI, or else one named after the namespace of the shape. */
    private static PackageInfo packageOf(String iri) {
        Matcher parts = SHAPE_IRI.matcher(iri);
        return parts.matches()
                ? new PackageInfo(parts.group(2), parts.group(1))
                : new PackageInfo(iri.substring(0, Math.max(iri.lastIndexOf('/'), iri.lastIndexOf('#')) + 1));
    }

    /** The fields of one object, which knows what was read. {@code null} is as good as absent. */
    private static final class Fields {

        private final String of;
        private final Map<?, ?> values;
        private final Set<String> read = new HashSet<>();

        Fields(String of, Object item) {
            if (!(item instanceof Map<?, ?> map)) {
                throw new IllegalArgumentException("What is given as " + of + " is no object.");
            }
            this.of = of;
            this.values = map;
        }

        IllegalArgumentException error(String key, String problem) {
            return new IllegalArgumentException("The '" + key + "' of " + of + " " + problem + ".");
        }

        void checkAllRead() {
            for (Object key : values.keySet()) {
                if (!read.contains(key)) {
                    throw error(String.valueOf(key), "is not known to this library");
                }
            }
        }

        boolean has(String key) {
            return value(key) != null;
        }

        Object value(String key) {
            read.add(key);
            return values.get(key);
        }

        <V> V required(String key, Function<String, V> reader) {
            V value = reader.apply(key);
            if (value == null || value.equals("")) {
                throw error(key, "is missing");
            }
            return value;
        }

        /** Passes a field on when it is there. */
        <V> void with(String key, Function<String, V> reader, Consumer<V> to) {
            if (has(key)) {
                to.accept(reader.apply(key));
            }
        }

        private <V> V as(String key, Object value, Class<V> type, String what) {
            if (value != null && !type.isInstance(value)) {
                throw error(key, "is no " + what);
            }
            return type.cast(value);
        }

        String text(String key) {
            return as(key, value(key), String.class, "text");
        }

        Boolean bool(String key) {
            return as(key, value(key), Boolean.class, "true or false");
        }

        boolean flag(String key) {
            return Boolean.TRUE.equals(bool(key));
        }

        Double number(String key) {
            Number number = as(key, value(key), Number.class, "number");
            return number == null ? null : (Double) number.doubleValue();
        }

        Integer count(String key) {
            Object value = value(key);
            if (value == null) {
                return null;
            }
            if (value instanceof Long number && number >= 0 && number <= Integer.MAX_VALUE) {
                return number.intValue();
            }
            throw error(key, "is no whole number from 0 up");
        }

        List<?> list(String key) {
            List<?> list = as(key, value(key), List.class, "list");
            return list == null ? List.of() : list;
        }

        String[] texts(String key) {
            return list(key).stream()
                    .map(text -> as(key, text, String.class, "list of texts"))
                    .toArray(String[]::new);
        }

        String ref(String key) {
            return ref(key, value(key));
        }

        String[] refs(String key) {
            return list(key).stream().map(one -> ref(key, one)).toArray(String[]::new);
        }

        private String ref(String key, Object value) {
            if (value == null) {
                return null;
            } else if (value instanceof Map<?, ?> map && map.size() == 1 && map.get("id") instanceof String id) {
                return id;
            }
            throw error(key, "is no {\"id\": …}");
        }

        /** A value that is compared with those of nodes. */
        Object plain(Object value) {
            if (value instanceof Map<?, ?>) {
                return Ref.of(ref("value", value));
            } else if (value == null || value instanceof List<?>) {
                throw error("value", "is no text, number, true, false or {\"id\": …}");
            }
            return value;
        }
    }
}
