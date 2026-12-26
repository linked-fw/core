package cm.linked.query;

import cm.linked.Ref;
import cm.linked.ontology.Xsd;
import cm.linked.shape.NodeKind;
import cm.linked.shape.PropertyDefinition;
import cm.linked.wire.DebugText;
import cm.linked.wire.Encoder;
import cm.linked.wire.Json;
import cm.linked.wire.Term;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;
import java.util.function.Function;
import java.util.stream.Stream;

/** Turns Java values into terms. */
final class Terms {

    private Terms() {}

    /** The term of a string, number, boolean, date, node reference or expression. */
    static Term of(Object value) {
        if (value == null) {
            throw new IllegalArgumentException("null is no value to compare with; use isNotDefined() or isDefined().");
        }
        if (value instanceof Expression expression) {
            return expression.term();
        } else if (value instanceof NodeReference node) {
            return of(node);
        } else if (value instanceof String text) {
            return new Term.Value(DebugText.value(text));
        } else if (value instanceof Boolean) {
            return new Term.Value(value);
        } else if (value instanceof Number number) {
            return new Term.Value(Json.toDouble(Checks.fixed(number)));
        } else if (value instanceof Enum<?>) {
            throw new IllegalArgumentException("An enum is no value; give its name() or another string for it.");
        }
        return new Term.Value(instant(value));
    }

    static Term of(NumberOperand number) {
        return number instanceof SizeExpression count ? of(count) : of((Expression) number);
    }

    static Term of(SizeExpression count) {
        return Checks.given(count, "The count").term();
    }

    /** The term of an argument of a property or a computed value. Only a property takes a count, as in the core. */
    static Term argument(Expression of, Object value) {
        if (value instanceof SizeExpression count && of.route != null) {
            return of(count);
        } else if (value instanceof SizeExpression) {
            throw new IllegalArgumentException("A count is no argument of a computed value. Turn it round, "
                    + "p.friends().size().lt(p.name.strlen()), or use it with a property.");
        }
        return of(value);
    }

    static Term of(NodeOperand node) {
        return node instanceof NodePath<?> path ? path.route.term() : of((NodeReference) node);
    }

    static Term of(NodeReference given) {
        NodeReference node = Ids.reference(given);
        if (node instanceof Ref ref) {
            return new Term.Node(ref.id());
        } else if (node instanceof Context context) {
            return context.term(null);
        }
        throw new IllegalArgumentException(
                node == null
                        ? "null is no node to compare with; use isNotDefined()."
                        : "Not a reference to a node: " + node);
    }

    static Term of(Condition condition) {
        if (condition instanceof BooleanValue truth) {
            return truth.term();
        } else if (condition instanceof SetCondition set) {
            return set.term();
        }
        throw new IllegalArgumentException("A condition is needed, such as p.name.eq(\"Moa\"); got " + condition + ".");
    }

    /** A condition that stands on its own. */
    static Term whole(Condition condition) {
        Term term = of(condition);
        PropertyDefinition property = property(term);
        if (term instanceof Term.Value || property != null && !Xsd.boolean_.equals(property.datatype())) {
            throw new IllegalArgumentException("A condition on its own compares something, or is a property with the "
                    + "datatype xsd:boolean; "
                    + (property == null ? "a plain value" : "'" + property.label() + "'")
                    + " is neither. Compare it: .eq(true).");
        }
        return part(term);
    }

    /** What a callback gives as a condition on its own. */
    static <N> Term condition(Function<? super N, ? extends Condition> condition, N subject) {
        return whole(Checks.<N, Condition>call(condition, subject, "The condition"));
    }

    /**
     * A condition inside another. A property alone may stand there when its values can be booleans: it states that they
     * are, or no datatype.
     */
    static Term part(Term condition) {
        PropertyDefinition property = property(condition);
        if (property == null) {
            if (condition instanceof Term.Path || condition instanceof Term.Context) {
                throw new IllegalArgumentException("A node or a value is no condition by itself. Compare it: .eq(…).");
            }
            return condition;
        }
        boolean literal = property.nodeKind() == NodeKind.LITERAL && !property.list();
        if (!literal || property.datatype() != null && !Xsd.boolean_.equals(property.datatype())) {
            throw new IllegalArgumentException("'" + property.label() + "' is no condition: it holds "
                    + (literal ? "values of the datatype " + property.datatype() : "nodes or a list")
                    + " and no booleans. Compare it, or ask isDefined().");
        }
        return condition;
    }

    /** The property a term is by itself, or {@code null}. */
    private static PropertyDefinition property(Term term) {
        if (term instanceof Term.Path path) {
            return path.path().last();
        }
        return term instanceof Term.Context context ? context.property() : null;
    }

    /** The terms a term is made of. */
    static Stream<Term> parts(Term term) {
        if (term instanceof Term.Binary binary) {
            return Stream.of(binary.left(), binary.right());
        } else if (term instanceof Term.In in) {
            return Stream.concat(Stream.of(in.value()), in.members().stream());
        } else if (term instanceof Term.Not not) {
            return Stream.of(not.condition());
        } else if (term instanceof Term.Call call) {
            return call.arguments().stream();
        } else if (term instanceof Term.Aggregate aggregate) {
            return Stream.of(aggregate.argument());
        } else if (term instanceof Term.Quantifier quantifier) {
            return Stream.of(quantifier.predicate());
        } else if (term instanceof Term.Chain chain) {
            return Stream.of(chain.left(), chain.right());
        }
        return Stream.empty();
    }

    /** Both conditions, as {@code first.and(second)} gives them: one on a set goes first. The first may be missing. */
    static Term both(Term first, Term second) {
        if (first == null) {
            return second;
        } else if (isOnSet(first)) {
            return new Term.Chain("and", first, second);
        } else if (isOnSet(second)) {
            return new Term.Chain("and", second, first);
        }
        return new Term.Binary("and", first, second);
    }

    private static boolean isOnSet(Term condition) {
        return condition instanceof Term.Quantifier || condition instanceof Term.Chain;
    }

    private static Instant instant(Object value) {
        Instant instant;
        if (value instanceof Instant exact) {
            instant = exact;
        } else if (value instanceof OffsetDateTime dateTime) {
            instant = dateTime.toInstant();
        } else if (value instanceof ZonedDateTime dateTime) {
            instant = dateTime.toInstant();
        } else if (value instanceof LocalDate date) {
            instant = date.atStartOfDay(ZoneOffset.UTC).toInstant();
        } else {
            throw new IllegalArgumentException("A " + value.getClass().getName()
                    + " is no value. Use a String, a Number, a Boolean, an Instant, an OffsetDateTime, a ZonedDateTime "
                    + "or a LocalDate.");
        }
        return Encoder.checkDate(instant).truncatedTo(ChronoUnit.MILLIS);
    }
}
