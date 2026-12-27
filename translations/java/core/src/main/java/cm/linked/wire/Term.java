package cm.linked.wire;

import cm.linked.Ref;
import cm.linked.shape.PropertyDefinition;
import cm.linked.shape.ShapeDefinition;
import java.util.List;
import java.util.function.Supplier;
import java.util.stream.Stream;

/** An expression: something with a value, or a condition. */
public sealed interface Term {

    /** The terms this one is made of. */
    default Stream<Term> parts() {
        if (this instanceof Term.Binary binary) {
            return Stream.of(binary.left(), binary.right());
        } else if (this instanceof Term.In in) {
            return Stream.concat(Stream.of(in.value()), in.members().stream());
        } else if (this instanceof Term.Not not) {
            return Stream.of(not.condition());
        } else if (this instanceof Term.Call call) {
            return call.arguments().stream();
        } else if (this instanceof Term.Aggregate aggregate) {
            return Stream.of(aggregate.argument());
        } else if (this instanceof Term.Quantifier quantifier) {
            return Stream.of(quantifier.predicate());
        } else if (this instanceof Term.Chain chain) {
            return Stream.of(chain.left(), chain.right());
        }
        return Stream.empty();
    }

    /**
     * A plain value.
     *
     * @param value a {@link String}, {@link Boolean}, {@link Number}, {@link java.time.Instant} or {@link cm.linked.TypedLiteral}
     */
    record Value(Object value) implements Term {}

    /**
     * A node by its id.
     *
     * @param id the id
     */
    record Node(String id) implements Term {}

    /**
     * A node known by name where the query runs, or one of its properties.
     *
     * @param name the name of the context
     * @param property the property, or {@code null} for the node
     * @param value looks up the node it stands for here, which may be {@code null}
     */
    record Context(String name, PropertyDefinition property, Supplier<Ref> value) implements Term {}

    /**
     * The values at the end of a path.
     *
     * @param path the path from the node the expression is about
     */
    record Path(PropertyPath path) implements Term {}

    /**
     * A comparison, a calculation, or {@code and}/{@code or}.
     *
     * @param operator the operator as it is written
     * @param left the left side
     * @param right the right side
     */
    record Binary(String operator, Term left, Term right) implements Term {}

    /**
     * Whether a value is among others.
     *
     * @param negated whether it must not be
     * @param value the value
     * @param members the others
     */
    record In(boolean negated, Term value, List<Term> members) implements Term {
        /** Copies the list. */
        public In {
            members = List.copyOf(members);
        }
    }

    /**
     * The opposite of a condition.
     *
     * @param condition the condition
     */
    record Not(Term condition) implements Term {}

    /**
     * A function call.
     *
     * @param name the name as it is written
     * @param arguments the arguments
     */
    record Call(String name, List<Term> arguments) implements Term {
        /** Copies the list. */
        public Call {
            arguments = List.copyOf(arguments);
        }
    }

    /**
     * A value computed from all values: {@code count}, {@code min} or {@code max}.
     *
     * @param name the name as it is written
     * @param argument what it is computed from
     */
    record Aggregate(String name, Term argument) implements Term {}

    /**
     * A condition on the members of a set. "Every member meets p" is kept as "no member meets not p".
     *
     * @param path the path to the set
     * @param castTo the shape the members are read as, when it is not the one the path leads to
     * @param memberShape the shape the predicate is written for
     * @param member the member, where the paths of the predicate about it start
     * @param predicate the condition on a member
     * @param negated whether no member may meet the predicate
     */
    record Quantifier(
            PropertyPath path,
            ShapeDefinition castTo,
            ShapeDefinition memberShape,
            PropertyPath member,
            Term predicate,
            boolean negated)
            implements Term {}

    /**
     * Conditions chained onto a {@link Quantifier}. Never merged into one object when written.
     *
     * @param operator {@code and} or {@code or}
     * @param left a quantifier or a chain
     * @param right any condition
     */
    record Chain(String operator, Term left, Term right) implements Term {}
}
