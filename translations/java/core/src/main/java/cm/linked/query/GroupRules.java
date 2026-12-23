package cm.linked.query;

import cm.linked.wire.SelectModel;
import cm.linked.wire.SelectModel.Field;
import cm.linked.wire.Term;
import java.util.List;
import java.util.stream.Stream;

/** What a select must look like to be grouped. */
final class GroupRules {

    private GroupRules() {}

    static void check(SelectModel select, List<String> keys) {
        if (keys.isEmpty()) {
            throw refused("needs at least one field to group by");
        }
        if (select.target().one()) {
            throw refused("groups many rows; it cannot follow forId or one()");
        }
        if (!select.sort().isEmpty()) {
            throw refused("cannot follow orderBy, which sorts single nodes; sort the groups after it: "
                    + "groupBy(…).orderBy(\"n\", DESC)");
        }
        if (!select.preloads().isEmpty()) {
            throw refused("cannot follow preload: a row holds keys and aggregates only");
        }
        for (String key : keys) {
            field(select, key);
        }
        for (Field field : fields(select)) {
            checkField(field, keys.contains(field.name()));
        }
        if (select.where() != null && hasAggregate(select.where())) {
            throw refused("cannot follow a where with an aggregate, which filters nodes before they are grouped; "
                    + "filter the groups after it: groupBy(…).having(\"n\", n -> n.gt(1))");
        }
    }

    /** The field with a name. */
    static Field field(SelectModel select, String name) {
        return fields(select).stream()
                .filter(field -> name.equals(field.name()))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException(
                        "\"" + name + "\" is not a named field of the select. Name it there: p.hobby.as(\"" + name
                                + "\")."));
    }

    private static List<Field> fields(SelectModel select) {
        return select.fields() == null ? List.of() : select.fields();
    }

    private static void checkField(Field field, boolean key) {
        if (field.name() == null) {
            throw refused("needs a name for every field: p.hobby.as(\"hobby\")");
        }
        String name = "the field \"" + field.name() + "\" ";
        boolean aggregate = field.count() || (field.value() != null && hasAggregate(field.value()));
        if (field.selection() != null) {
            throw refused("cannot use " + name + "with a select of its own: a row holds keys and aggregates only");
        } else if (field.filter() != null) {
            throw refused("cannot use " + name + "with a filter on its path; filter the nodes with where first");
        } else if (key && aggregate) {
            throw refused("cannot group by " + name + "as it is an aggregate");
        } else if (key && field.value() != null) {
            throw refused("cannot group by " + name + "as it is computed; a key is a path");
        } else if (key && field.path().last() != null && field.path().last().list()) {
            throw refused("cannot group by " + name + "as it is a list, which is read as a whole");
        } else if (!key && !aggregate) {
            throw refused("cannot use " + name + "which is neither a key nor an aggregate: group by it too, or take its "
                    + "min(), max() or countDistinct()");
        } else if (aggregate && field.value() != null && readsOutsideAggregate(field.value())) {
            throw refused("cannot use " + name + "which combines an aggregate with the value of a single node");
        }
    }

    private static IllegalArgumentException refused(String reason) {
        return new IllegalArgumentException("groupBy " + reason + ".");
    }

    private static boolean hasAggregate(Term term) {
        return term instanceof Term.Aggregate || parts(term).anyMatch(GroupRules::hasAggregate);
    }

    private static boolean readsOutsideAggregate(Term term) {
        return term instanceof Term.Path
                || (!(term instanceof Term.Aggregate) && parts(term).anyMatch(GroupRules::readsOutsideAggregate));
    }

    private static Stream<Term> parts(Term term) {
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
}
