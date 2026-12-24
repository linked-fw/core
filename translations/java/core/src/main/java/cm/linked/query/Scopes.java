package cm.linked.query;

import cm.linked.wire.Depth;
import cm.linked.wire.PropertyPath;
import cm.linked.wire.SelectModel.Field;
import cm.linked.wire.Term;
import java.util.List;

/**
 * Refuses a path of an outer node in a callback about a member, such as one of {@code p} in {@code p.friends().some(f ->
 * …)}. The JSON has no form for it: it writes a path by its labels alone, which would be read from the member.
 */
final class Scopes {

    private Scopes() {}

    /** A condition on a member. */
    static Term forMember(Term condition, PropertyPath member) {
        return Depth.guard(() -> {
            check(condition, member);
            return condition;
        });
    }

    /** What is read of a member. */
    static List<Field> forMember(List<Field> fields, PropertyPath member) {
        for (Field field : fields) {
            if (field.path() != null) {
                check(field.path(), member);
            } else {
                forMember(field.value(), member);
            }
        }
        return fields;
    }

    /** One path of a member. What is inside a quantifier or a select on it was checked when that was made. */
    static void check(PropertyPath path, PropertyPath member) {
        if (!path.startsAt(member)) {
            throw new IllegalArgumentException(
                    (path.length() == 0 ? "The outer node" : "'" + path.labels() + "' of an outer node")
                            + " is used in a callback about a member. The JSON has no form for that: it would be read from "
                            + "the member. Use only what the callback gets, and put the rest in a condition beside it.");
        }
    }

    private static void check(Term term, PropertyPath member) {
        if (term instanceof Term.Path path) {
            check(path.path(), member);
        } else if (term instanceof Term.Quantifier set) {
            check(set.path(), member);
        } else {
            Terms.parts(term).forEach(part -> check(part, member));
        }
    }
}
