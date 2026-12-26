package cm.linked.query;

import cm.linked.Iri;
import cm.linked.Prefix;
import cm.linked.Ref;
import cm.linked.TypedLiteral;
import cm.linked.UnknownPrefixException;
import cm.linked.ontology.Rdf;
import cm.linked.ontology.Xsd;
import cm.linked.wire.SelectModel;
import java.math.BigDecimal;
import java.math.BigInteger;
import java.time.DateTimeException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.UnaryOperator;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/** Reads the plain values that a dataset answers with. What does not fit is refused, by the name of the field. */
final class Answers {

    /** How a date is marked, as JSON has none. */
    private static final String DATE = "__dt";

    private static final Set<String> WHOLE = Stream.of(
                    "integer",
                    "long",
                    "int",
                    "short",
                    "byte",
                    "nonNegativeInteger",
                    "positiveInteger",
                    "nonPositiveInteger",
                    "negativeInteger",
                    "unsignedLong",
                    "unsignedInt",
                    "unsignedShort",
                    "unsignedByte")
            .map(name -> Xsd.NAMESPACE + name)
            .collect(Collectors.toUnmodifiableSet());

    private Answers() {}

    /** Whether the values of a datatype are numbers. */
    static boolean isNumber(String datatype) {
        return datatype != null
                && (WHOLE.contains(datatype)
                        || Set.of(Xsd.decimal, Xsd.double_, Xsd.float_).contains(datatype));
    }

    /** The rows of a select. */
    static List<Row> rows(Object answer, Columns columns) {
        if (!(answer instanceof List<?> items)) {
            throw new AnswerException(null, "a list of rows is needed, not " + kind(answer) + ".");
        }
        List<Row> rows = new ArrayList<>(items.size());
        for (Object item : items) {
            rows.add(row(null, item, columns));
        }
        return Collections.unmodifiableList(rows);
    }

    /** The row of a select for one node. */
    static Optional<Row> row(Object answer, Columns columns) {
        return answer == null ? Optional.empty() : Optional.of(row(null, answer, columns));
    }

    /**
     * Refuses a row about a node that was not asked for. An id with a prefix that is not known here cannot be compared.
     */
    static Row asked(Row row, SelectModel query) {
        SelectModel.Target target = query.target();
        String id = target.subject() == null || target.subject().context()
                ? null
                : target.subject().value();
        return id == null ? row : about(id, row);
    }

    /** Refuses a row about another node than this one. */
    static Row about(String id, Row row) {
        if (!isSame(id, row.id())) {
            throw new AnswerException("id", "the row is about <" + row.id() + ">, and <" + id + "> was asked for.");
        }
        return row;
    }

    /** Whether an answer has the id that was asked for, which it may spell out. Of a prefix nobody knows nothing is said. */
    static boolean isSame(String asked, String answered) {
        try {
            return asked.equals(answered) || Prefix.toFull(asked).equals(answered);
        } catch (UnknownPrefixException unknown) {
            return true;
        }
    }

    /** The number a count is answered with. */
    static long count(Object answer) {
        if (answer instanceof Number number) {
            BigInteger whole = whole(number);
            if (whole != null && whole.signum() >= 0 && whole.bitLength() < Long.SIZE) {
                return whole.longValue();
            }
        }
        throw new AnswerException(
                null,
                "a count is a whole number from 0, not " + (answer instanceof Number ? answer : kind(answer)) + ".");
    }

    /** The yes or no an ask is answered with. */
    static boolean ask(Object answer) {
        if (answer instanceof Boolean yes) {
            return yes;
        }
        throw new AnswerException(null, "a question is answered with true or false, not " + kind(answer) + ".");
    }

    /** An entry of an answer that is not made of rows. */
    static Object entry(Object answer, String key) {
        if (answer instanceof Map<?, ?> entries) {
            return entries.get(key);
        }
        throw new AnswerException(null, "an object is needed, not " + kind(answer) + ".");
    }

    /** The node that an entry stands for. */
    static Ref node(String field, Object value) {
        if (value instanceof Map<?, ?> entries && entries.get("id") instanceof String id) {
            return Ref.of(id);
        }
        throw new AnswerException(field, "a node is needed, not " + kind(value) + ".");
    }

    private static Row row(String field, Object value, Columns columns) {
        if (!(value instanceof Map<?, ?> entries)) {
            throw new AnswerException(
                    field, (field == null ? "a row" : "a node") + " is needed, not " + kind(value) + ".");
        }
        String id = null;
        if (columns.identified()) {
            if (!(entries.get("id") instanceof String text)) {
                throw new AnswerException("id", "a row has the id of its node, not " + kind(entries.get("id")) + ".");
            }
            // The answer to a write repeats the ids it was given, whatever they are.
            if (text.isEmpty() || !columns.echo() && !Iri.isAbsolute(text) && !text.startsWith("_:")) {
                throw new AnswerException(
                        field == null ? "id" : field, "a node has an IRI as its id, not " + kind(text) + ".");
            }
            id = text;
        }
        Map<String, Object> values = new LinkedHashMap<>();
        for (Map.Entry<String, Columns.Column> column : columns.entries()) {
            String key = column.getKey();
            Object entry = entries.get(key);
            if (columns.echo() && columns.many(key) && (entry == null || isChange(entry))) {
                values.put(key, entry == null ? null : changed(key, (Map<?, ?>) entry, column.getValue()));
            } else {
                values.put(key, read(key, entry, column.getValue()));
            }
        }
        return new Row(id, columns, values);
    }

    private static boolean isChange(Object entry) {
        return entry instanceof Map<?, ?> both && (both.containsKey("added") || both.containsKey("removed"));
    }

    private static Changed changed(String field, Map<?, ?> both, Columns.Column column) {
        return new Changed(
                (List<?>) read(field, both.get("added"), column), (List<?>) read(field, both.get("removed"), column));
    }

    private static Object read(String field, Object value, Columns.Column column) {
        if (column instanceof Columns.Nodes nodes) {
            return each(field, value, nodes.many(), one -> row(field, one, nodes.rows()));
        } else if (column instanceof Columns.Values values) {
            return each(field, value, values.many(), one -> {
                boolean node = one instanceof Map<?, ?> entries && !entries.containsKey(DATE) && !isTyped(entries);
                return node
                        ? row(field, one, Columns.NODE)
                        : literal(field, one, values.property().datatype());
            });
        } else if (column instanceof Columns.Size) {
            return literal(field, value, Xsd.integer);
        }
        return value == null ? null : literal(field, value, ((Columns.Computed) column).datatype());
    }

    private static Object each(String field, Object value, boolean many, UnaryOperator<Object> read) {
        if (!many) {
            return value == null ? null : read.apply(value);
        } else if (value == null) {
            return List.of();
        } else if (!(value instanceof List<?> items)) {
            throw new AnswerException(field, "a list is needed, not " + kind(value) + ".");
        } else {
            List<Object> all = new ArrayList<>(items.size());
            for (Object item : items) {
                if (item == null) {
                    throw new AnswerException(field, "the list holds null.");
                }
                all.add(read.apply(item));
            }
            return Collections.unmodifiableList(all);
        }
    }

    /** One value by its datatype; without one it stays what it is. */
    private static Object literal(String field, Object value, String datatype) {
        if (value instanceof Map<?, ?> marked && marked.containsKey(DATE)) {
            Instant instant = instant(field, marked.get(DATE));
            return Xsd.date.equals(datatype)
                    ? instant.atOffset(ZoneOffset.UTC).toLocalDate()
                    : dated(field, instant, datatype);
        } else if (value instanceof Map<?, ?> typed && isTyped(typed) && (datatype == null || !isKnown(datatype))) {
            return typed(field, typed);
        } else if (value instanceof Map || value instanceof List || value == null) {
            throw new AnswerException(field, "one value is needed, not " + kind(value) + ".");
        } else if (datatype == null) {
            return value instanceof Integer || value instanceof Short || value instanceof Byte
                    ? (Object) ((Number) value).longValue()
                    : value;
        } else if (WHOLE.contains(datatype)) {
            BigInteger whole = value instanceof Number number ? whole(number) : null;
            if (whole == null) {
                throw misfit(field, value, "a whole number");
            }
            return whole.bitLength() < Long.SIZE ? (Object) whole.longValue() : whole;
        }
        switch (datatype) {
            case Xsd.decimal:
                if (value instanceof Number number) {
                    return decimal(number);
                }
                throw misfit(field, value, "a number");
            case Xsd.double_, Xsd.float_:
                if (value instanceof Number number && Double.isFinite(number.doubleValue())) {
                    return number.doubleValue();
                }
                throw misfit(field, value, "a number");
            case Xsd.boolean_:
                if (value instanceof Boolean) {
                    return value;
                }
                throw misfit(field, value, "true or false");
            case Xsd.date:
                return day(field, value);
            case Xsd.dateTime:
                return instant(field, value);
            case Xsd.string:
                if (value instanceof String) {
                    return value;
                }
                throw misfit(field, value, "a text");
            default:
                return value instanceof String text && isOther(datatype)
                        ? QueryExtension.literal(text, datatype)
                        : value;
        }
    }

    /** Whether an object of an answer is a literal with its datatype; it is written in two ways. */
    private static boolean isTyped(Map<?, ?> value) {
        return !value.containsKey("id")
                && (value.containsKey("@value") || value.containsKey("lexical") && value.containsKey("datatype"));
    }

    private static TypedLiteral typed(String field, Map<?, ?> value) {
        boolean marked = value.containsKey("@value");
        if (value.get(marked ? "@value" : "lexical") instanceof String text
                && value.get(marked ? "@type" : "datatype") instanceof String datatype
                && !datatype.isEmpty()) {
            return QueryExtension.literal(text, datatype);
        }
        throw new AnswerException(field, "a literal has a text and the IRI of its datatype.");
    }

    /** Whether the values of a datatype have a type of their own in Java. */
    private static boolean isKnown(String datatype) {
        return isNumber(datatype)
                || Set.of(Xsd.boolean_, Xsd.date, Xsd.dateTime, Xsd.string).contains(datatype);
    }

    /** Whether a datatype is neither of XSD nor of RDF. The texts of those are given as they are. */
    private static boolean isOther(String datatype) {
        return !datatype.startsWith(Xsd.NAMESPACE) && !datatype.startsWith(Rdf.NAMESPACE);
    }

    private static Object dated(String field, Instant instant, String datatype) {
        if (datatype == null || datatype.equals(Xsd.dateTime)) {
            return instant;
        }
        throw new AnswerException(field, "a date is not what this property holds.");
    }

    private static LocalDate day(String field, Object value) {
        try {
            if (value instanceof String text && text.length() == "2024-02-29".length()) {
                return LocalDate.parse(text);
            }
        } catch (DateTimeException e) {
            throw misfit(field, value, "a date");
        }
        return instant(field, value).atOffset(ZoneOffset.UTC).toLocalDate();
    }

    private static Instant instant(String field, Object value) {
        try {
            if (value instanceof String text) {
                return OffsetDateTime.parse(text).toInstant();
            }
        } catch (DateTimeException e) {
            throw misfit(field, value, "a date with a time and an offset");
        }
        throw misfit(field, value, "a date");
    }

    /** The number as a whole one, or {@code null} when it has a fraction. */
    static BigInteger whole(Number number) {
        if (number instanceof BigInteger whole) {
            return whole;
        } else if (number instanceof BigDecimal || number instanceof Double || number instanceof Float) {
            BigDecimal exact;
            try {
                exact = decimal(number).stripTrailingZeros();
            } catch (NumberFormatException notFinite) {
                return null;
            }
            // A huge exponent would fill the memory with zeros.
            return exact.scale() > 0 || exact.precision() - exact.scale() > 1000 ? null : exact.toBigInteger();
        }
        return BigInteger.valueOf(number.longValue());
    }

    static BigDecimal decimal(Number number) {
        return number instanceof BigDecimal exact ? exact : new BigDecimal(number.toString());
    }

    private static AnswerException misfit(String field, Object value, String needed) {
        return new AnswerException(field, needed + " is needed, not " + kind(value) + ".");
    }

    /** What a value is, with the value when it is short. */
    static String kind(Object value) {
        if (value == null) {
            return "null";
        } else if (value instanceof Map) {
            return "an object";
        } else if (value instanceof List) {
            return "a list";
        } else if (value instanceof String text) {
            return "the text \"" + (text.length() > 40 ? text.substring(0, 40) + "…" : text) + "\"";
        }
        return value.toString();
    }
}
