package cm.linked.query;

import cm.linked.shape.PropertyDefinition;
import cm.linked.wire.Depth;
import cm.linked.wire.PropertyPath;
import cm.linked.wire.Term;

/**
 * Finds paths in a condition that start at another node than the condition is about, such as one of {@code p} in {@code
 * p.friends().some(f -> …)}. The JSON writes them by their labels alone, so they are read from the member.
 */
final class Scopes {

    private Scopes() {}

    /** Refuses such a path in the condition of a change, which would be made to other nodes than was meant. */
    static Term forChange(Term condition, PropertyPath subject) {
        return Depth.guard(() -> {
            checkAll(condition, subject);
            return condition;
        });
    }

    private static void checkAll(Term term, PropertyPath node) {
        if (term instanceof Term.Path path) {
            checkChange(path.path(), node);
        } else if (term instanceof Term.Quantifier set) {
            checkChange(set.path(), node);
            checkAll(set.predicate(), set.member());
        } else {
            Terms.parts(term).forEach(part -> checkAll(part, node));
        }
    }

    private static void checkChange(PropertyPath path, PropertyPath node) {
        if (!path.startsAt(node)) {
            throw new IllegalArgumentException("The condition of an update or delete reads " + name(path)
                    + " of an outer node inside any, all or none. The JSON would read it from the member instead, and "
                    + "other nodes would be changed than you mean. Select the nodes first, and change them by id.");
        }
    }

    /**
     * Refuses to compare a member with an outer node, for which the core has no form.
     *
     * @param literal whether the member is a literal, which the core compares with no outer path at all
     */
    static Term forMember(Term condition, PropertyPath member, boolean literal) {
        return Depth.guard(() -> {
            checkOperands(condition, member, literal);
            return condition;
        });
    }

    private static void checkOperands(Term term, PropertyPath member, boolean literal) {
        if (term instanceof Term.Quantifier) {
            return;
        }
        if (term instanceof Term.Binary comparison
                && comparison.right() instanceof Term.Path operand
                && !operand.path().startsAt(member)
                && (literal || isNode(operand.path()))) {
            throw new IllegalArgumentException("A member cannot be compared with " + name(operand.path())
                    + " of the outer node: the JSON would read it from the member.");
        }
        Terms.parts(term).forEach(part -> checkOperands(part, member, literal));
    }

    private static boolean isNode(PropertyPath path) {
        PropertyDefinition last = path.last();
        return last == null || last.valueShape() != null || last.valueClass() != null;
    }

    private static String name(PropertyPath path) {
        return path.length() == 0 ? "the id" : "'" + path.labels() + "'";
    }
}
