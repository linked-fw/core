package cm.linked.shape;

import cm.linked.Ref;
import cm.linked.TypedLiteral;
import java.util.List;
import java.util.function.Supplier;
import java.util.stream.Stream;

/**
 * The metadata of one property of a shape. The generated model builds these; read them from {@link
 * ShapeDefinition#properties()}.
 *
 * <p>Getters return {@code null} for what the property does not state.
 */
public final class PropertyDefinition {

    /**
     * The {@code $type} of a node: its classes, as facts about the node. It is on every shape without being one of its
     * declared properties.
     */
    public static final PropertyDefinition NODE_TYPE = new PropertyDefinition(
            new Builder("$type").relation().path("http://www.w3.org/1999/02/22-rdf-syntax-ns#type"),
            Shape.PACKAGE.shapeIri("Shape"),
            null);

    private static final String MATCH = Shape.PACKAGE.shapeIri("Shape") + ".$match/";

    private final Builder data;
    private final String id;
    private final ShapeDefinition declaringShape;

    PropertyDefinition(Builder data, String shapeId, ShapeDefinition declaringShape) {
        this.declaringShape = declaringShape;
        this.data = new Builder(data);
        this.id = data.id == null ? shapeId + "." + data.label : data.id;
    }

    /**
     * The step of a path to every node of a shape, which no relation leads to: {@code match} of a generated model. It is
     * no property of any shape.
     */
    public static PropertyDefinition match(ShapeDefinition shape) {
        return new PropertyDefinition(
                new Builder("match(" + shape.name() + ")")
                        .relation()
                        .id(MATCH + shape.id())
                        .valueShape(() -> shape),
                null,
                null);
    }

    /** Whether this is the step to every node of a shape. */
    public boolean isMatch() {
        return id.startsWith(MATCH);
    }

    /** A property whose values are literals. */
    public static Builder literal(String label) {
        return new Builder(label).literal();
    }

    /** A property whose values are nodes. */
    public static Builder relation(String label) {
        return new Builder(label).relation();
    }

    /** A property whose values may be literals and nodes. */
    public static Builder untyped(String label) {
        return new Builder(label);
    }

    /** The IRI of the property: that of the shape that declares it, a dot and the label. */
    public String id() {
        return id;
    }

    /** The shape that declares the property. */
    public ShapeDefinition declaringShape() {
        return declaringShape == null ? Shape_.SHAPE.definition() : declaringShape;
    }

    /** The name of the property in queries. */
    public String label() {
        return data.label;
    }

    /** The path from the node to the values. */
    public PathExpression path() {
        return data.path;
    }

    /** What the values can be. */
    public NodeKind nodeKind() {
        return data.nodeKind;
    }

    /** The IRI of the datatype. */
    public String datatype() {
        return data.datatype;
    }

    /** Whether the values are strings, as the interface of the shape declares, though no datatype says so. */
    public boolean isText() {
        return data.text && data.datatype == null;
    }

    /** The least number of values. */
    public Integer minCount() {
        return data.minCount;
    }

    /** The greatest number of values. */
    public Integer maxCount() {
        return data.maxCount;
    }

    /** The IRI of the class of the values. */
    public String valueClass() {
        return data.valueClass;
    }

    /** The shape of the values. */
    public ShapeDefinition valueShape() {
        return data.valueShape == null ? null : data.valueShape.get();
    }

    /** Whether the values are part of the node. */
    public boolean contains() {
        return data.contains;
    }

    /** Whether the value is one ordered list. */
    public boolean list() {
        return data.list;
    }

    /** What the members of a {@link #list()} are: {@code LITERAL}, {@code IRI}, or {@code null} for both. */
    public NodeKind listMemberKind() {
        return data.listMemberKind;
    }

    /** The regular expression that string values match. */
    public String pattern() {
        return data.pattern;
    }

    /**
     * Whether a string matches {@link #pattern()} somewhere, or there is none.
     *
     * @throws IllegalArgumentException when that takes too long to find out
     */
    public boolean matchesPattern(String value) {
        return data.compiledPattern == null || data.compiledPattern.isFoundIn(value);
    }

    /** The flags of {@link #pattern()}. */
    public String patternFlags() {
        return data.patternFlags;
    }

    /** The least length of a string value. */
    public Integer minLength() {
        return data.minLength;
    }

    /** The greatest length of a string value. */
    public Integer maxLength() {
        return data.maxLength;
    }

    /** The least value of a number. */
    public Double minInclusive() {
        return data.minInclusive;
    }

    /** The greatest value of a number. */
    public Double maxInclusive() {
        return data.maxInclusive;
    }

    /** The number that values must exceed. */
    public Double minExclusive() {
        return data.minExclusive;
    }

    /** The number that values must stay below. */
    public Double maxExclusive() {
        return data.maxExclusive;
    }

    /** The allowed values: strings, numbers, booleans and {@link Ref}s. */
    public List<Object> in() {
        return data.in == null ? List.of() : data.in;
    }

    /** A value that must be among the values. */
    public Object hasValue() {
        return data.hasValue;
    }

    /** The value to assume when there is none. */
    public Object defaultValue() {
        return data.defaultValue;
    }

    /** The IRI of a property with the same values. */
    public String equalTo() {
        return data.equalTo;
    }

    /** The IRI of a property that shares no value with this one. */
    public String disjoint() {
        return data.disjoint;
    }

    /** The IRI of a property whose values are all greater. */
    public String lessThan() {
        return data.lessThan;
    }

    /** The IRI of a property whose values are all greater or the same. */
    public String lessThanOrEquals() {
        return data.lessThanOrEquals;
    }

    /** Whether each language has at most one value. */
    public boolean uniqueLang() {
        return Boolean.TRUE.equals(data.uniqueLang);
    }

    /** The languages a value may be in, or {@code null}. */
    public List<String> languageIn() {
        return data.languageIn;
    }

    /** The regular expression flags to store, when they are other than those of the pattern. */
    public String flags() {
        return data.flags;
    }

    /** What to say about values that do not fit. */
    public List<String> message() {
        return data.message;
    }

    /** The IRI of how bad it is when a value does not fit. */
    public String severity() {
        return data.severity;
    }

    /** The least number of values that fit the qualified shape. */
    public Integer qualifiedMinCount() {
        return data.qualifiedMinCount;
    }

    /** The IRIs of properties of the values. */
    public List<String> valueProperties() {
        return data.valueProperties;
    }

    /** The IRI of the property of the values to sort them by. */
    public String sortBy() {
        return data.sortBy;
    }

    /** The name for people. */
    public String name() {
        return data.name;
    }

    /** What the property means. */
    public String description() {
        return data.description;
    }

    /** The position among the properties when shown. */
    public Double order() {
        return data.order;
    }

    /** The IRI of the group the property is shown in. */
    public String group() {
        return data.group;
    }

    /** How important the property is for a short display. */
    public Double displayRank() {
        return data.displayRank;
    }

    /** Whether displays leave the property out. */
    public boolean displayHidden() {
        return Boolean.TRUE.equals(data.displayHidden);
    }

    /** Whether the values are not checked. */
    public boolean deactivated() {
        return Boolean.TRUE.equals(data.deactivated);
    }

    /** The options as they were given, for those where leaving one out is not the same as {@code false} or empty. */
    Builder stated() {
        return data;
    }
    /** Whether the property reads one value at most; any other reads a set. */
    public boolean isSingle() {
        return data.maxCount != null && data.maxCount <= 1;
    }

    @Override
    public String toString() {
        return id;
    }

    Builder copy() {
        return new Builder(data);
    }

    /** Collects the options of a property. */
    public static final class Builder {

        final String label;
        String id;
        PathExpression path;
        NodeKind nodeKind;
        boolean nodeKindGiven;
        String datatype;
        Integer minCount;
        Integer maxCount;
        String inferredDatatype;
        boolean inferredSingle;
        boolean text;
        String valueClass;
        Supplier<ShapeDefinition> valueShape;
        boolean contains;
        boolean list;
        NodeKind listMemberKind;
        String pattern;
        String patternFlags;
        JsPattern compiledPattern;
        Integer minLength;
        Integer maxLength;
        Double minInclusive;
        Double maxInclusive;
        Double minExclusive;
        Double maxExclusive;
        List<Object> in;
        Object hasValue;
        Object defaultValue;
        String equalTo;
        String disjoint;
        String lessThan;
        String lessThanOrEquals;
        Boolean uniqueLang;
        List<String> languageIn;
        String flags;
        List<String> message = List.of();
        String severity;
        Integer qualifiedMinCount;
        List<String> valueProperties = List.of();
        String sortBy;
        String name;
        String description;
        Double order;
        String group;
        Double displayRank;
        Boolean displayHidden;
        Boolean deactivated;

        private Builder(String label) {
            this.label = label;
        }

        private Builder(Builder other) {
            this.label = other.label;
            this.path = other.path;
            this.nodeKind = other.nodeKind;
            this.nodeKindGiven = other.nodeKindGiven;
            this.datatype = other.datatype;
            this.minCount = other.minCount;
            this.maxCount = other.maxCount;
            this.inferredDatatype = other.inferredDatatype;
            this.inferredSingle = other.inferredSingle;
            this.text = other.text;
            this.valueClass = other.valueClass;
            this.valueShape = other.valueShape;
            this.contains = other.contains;
            this.list = other.list;
            this.listMemberKind = other.listMemberKind;
            this.pattern = other.pattern;
            this.patternFlags = other.patternFlags;
            this.compiledPattern = other.compiledPattern;
            this.minLength = other.minLength;
            this.maxLength = other.maxLength;
            this.minInclusive = other.minInclusive;
            this.maxInclusive = other.maxInclusive;
            this.minExclusive = other.minExclusive;
            this.maxExclusive = other.maxExclusive;
            this.in = other.in;
            this.hasValue = other.hasValue;
            this.defaultValue = other.defaultValue;
            this.equalTo = other.equalTo;
            this.disjoint = other.disjoint;
            this.lessThan = other.lessThan;
            this.lessThanOrEquals = other.lessThanOrEquals;
            this.uniqueLang = other.uniqueLang;
            this.languageIn = other.languageIn;
            this.flags = other.flags;
            this.message = other.message;
            this.severity = other.severity;
            this.qualifiedMinCount = other.qualifiedMinCount;
            this.valueProperties = other.valueProperties;
            this.sortBy = other.sortBy;
            this.name = other.name;
            this.description = other.description;
            this.order = other.order;
            this.group = other.group;
            this.displayRank = other.displayRank;
            this.displayHidden = other.displayHidden;
            this.deactivated = other.deactivated;
        }

        private Builder literal() {
            this.nodeKind = NodeKind.LITERAL;
            return this;
        }

        private Builder relation() {
            this.nodeKind = NodeKind.IRI;
            return this;
        }

        /** The label the property was started with. */
        public String label() {
            return label;
        }

        /** For a shape that is data: the IRI of the property. */
        Builder id(String value) {
            this.id = value;
            return this;
        }

        /** The path, as {@link PathExpression#parse} reads it. */
        public Builder path(String value) {
            this.path = PathExpression.parse(value);
            return this;
        }

        /** The kinds of value. */
        public Builder nodeKind(NodeKind... kinds) {
            this.nodeKind = NodeKind.of(List.of(kinds));
            this.nodeKindGiven = true;
            return this;
        }

        /** The IRI of the datatype. */
        public Builder datatype(String value) {
            this.datatype = value;
            return this;
        }

        /** The datatype to use when none is given, nor inherited with the property this one narrows. */
        public Builder inferredDatatype(String value) {
            this.inferredDatatype = value;
            return this;
        }

        /** Says that the values are strings, for a property without a datatype. It is not part of the shape. */
        public Builder text() {
            this.text = true;
            return this;
        }

        /** Makes one the greatest number of values when none is given, nor inherited. */
        public Builder single() {
            this.inferredSingle = true;
            return this;
        }

        /** The least number of values. */
        public Builder minCount(int value) {
            this.minCount = value;
            return this;
        }

        /** The greatest number of values. */
        public Builder maxCount(int value) {
            this.maxCount = value;
            return this;
        }

        /** The IRI of the class of the values. */
        public Builder valueClass(String value) {
            this.valueClass = value;
            return this;
        }

        /** The shape of the values, looked up when it is first needed, so that shapes can name each other. */
        public Builder valueShape(Supplier<ShapeDefinition> value) {
            this.valueShape = value;
            return this;
        }

        /** Marks the values as part of the node. */
        public Builder contains() {
            this.contains = true;
            return this;
        }

        /** Makes the value one ordered list; the members are what the property was started as. */
        public Builder list() {
            this.list = true;
            return this;
        }

        /**
         * The regular expression that string values match, and its flags. It is kept the way JavaScript writes it, with
         * {@code /} and line ends escaped.
         */
        public Builder pattern(String value, String flags) {
            this.pattern = JsPattern.normalized(value);
            this.patternFlags = JsPattern.normalizedFlags(flags);
            this.compiledPattern = JsPattern.compile(value, flags);
            return this;
        }

        /** The least length of a string value. */
        public Builder minLength(int value) {
            this.minLength = value;
            return this;
        }

        /** The greatest length of a string value. */
        public Builder maxLength(int value) {
            this.maxLength = value;
            return this;
        }

        /** The least value of a number. */
        public Builder minInclusive(double value) {
            this.minInclusive = value;
            return this;
        }

        /** The greatest value of a number. */
        public Builder maxInclusive(double value) {
            this.maxInclusive = value;
            return this;
        }

        /** The number that values must exceed. */
        public Builder minExclusive(double value) {
            this.minExclusive = value;
            return this;
        }

        /** The number that values must stay below. */
        public Builder maxExclusive(double value) {
            this.maxExclusive = value;
            return this;
        }

        /** The allowed values: strings, numbers, booleans and {@link Ref}s. */
        public Builder in(Object... values) {
            this.in = Stream.of(values).map(Builder::option).toList();
            return this;
        }

        private static Object option(Object value) {
            if (value instanceof TypedLiteral) {
                throw new IllegalArgumentException(
                        "The allowed values, hasValue and defaultValue are strings, numbers, "
                                + "booleans, dates and nodes; a literal of another datatype has no form there.");
            }
            return value;
        }

        /** A value that must be among the values. */
        public Builder hasValue(Object value) {
            this.hasValue = option(value);
            return this;
        }

        /** The value to assume when there is none. */
        public Builder defaultValue(Object value) {
            this.defaultValue = option(value);
            return this;
        }

        /** The IRI of a property with the same values. */
        public Builder equalTo(String value) {
            this.equalTo = value;
            return this;
        }

        /** The IRI of a property that shares no value with this one. */
        public Builder disjoint(String value) {
            this.disjoint = value;
            return this;
        }

        /** The IRI of a property whose values are all greater. */
        public Builder lessThan(String value) {
            this.lessThan = value;
            return this;
        }

        /** The IRI of a property whose values are all greater or the same. */
        public Builder lessThanOrEquals(String value) {
            this.lessThanOrEquals = value;
            return this;
        }

        /** Says whether there is at most one value for each language. */
        public Builder uniqueLang(boolean value) {
            this.uniqueLang = value;
            return this;
        }

        /** The languages a value may be in. */
        public Builder languageIn(String... tags) {
            this.languageIn = List.of(tags);
            return this;
        }

        /** The regular expression flags to store with the property. */
        public Builder flags(String value) {
            this.flags = value;
            return this;
        }

        /** What to say about values that do not fit, in one or more texts. */
        public Builder message(String... texts) {
            this.message = List.of(texts);
            return this;
        }

        /** The IRI of how bad it is when a value does not fit. */
        public Builder severity(String iri) {
            this.severity = iri;
            return this;
        }

        /** The least number of values that fit the qualified shape. */
        public Builder qualifiedMinCount(int value) {
            this.qualifiedMinCount = value;
            return this;
        }

        /** The IRIs of properties of the values. */
        public Builder valueProperties(String... iris) {
            this.valueProperties = List.of(iris);
            return this;
        }

        /** The IRI of the property of the values to sort them by. */
        public Builder sortBy(String value) {
            this.sortBy = value;
            return this;
        }

        /** The name for people. */
        public Builder name(String value) {
            this.name = value;
            return this;
        }

        /** What the property means. */
        public Builder description(String value) {
            this.description = value;
            return this;
        }

        /** The position among the properties when shown. */
        public Builder order(double value) {
            this.order = value;
            return this;
        }

        /** The IRI of the group the property is shown in. */
        public Builder group(String value) {
            this.group = value;
            return this;
        }

        /** How important the property is for a short display. */
        public Builder displayRank(double value) {
            this.displayRank = value;
            return this;
        }

        /** Says whether displays leave the property out. */
        public Builder displayHidden(boolean value) {
            this.displayHidden = value;
            return this;
        }

        /** Says whether the values are left unchecked; {@code false} checks them again after an inherited {@code true}. */
        public Builder deactivated(boolean value) {
            this.deactivated = value;
            return this;
        }
    }
}
