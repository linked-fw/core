package cm.linked.wire;

import cm.linked.wire.SelectModel.Field;
import cm.linked.wire.SelectModel.Filter;
import cm.linked.wire.SelectModel.SubSelect;
import java.util.List;

/**
 * Lets what was written about one node be about another: a {@link SelectModel.Field} of a field set that a query uses, or
 * the condition of a filter that stands beside another condition on the same member.
 *
 * @param from where the paths start
 * @param to where they are to start
 */
public record Moved(PropertyPath from, PropertyPath to) {

    /** The fields, about the other node. */
    public List<Field> fields(List<Field> fields) {
        return from == to ? fields : fields.stream().map(this::field).toList();
    }

    private Field field(Field field) {
        SubSelect inner = field.selection();
        return new Field(
                path(field.path()),
                term(field.value()),
                field.count(),
                field.name(),
                field.shared(),
                filter(field.filter()),
                inner == null ? null : inner.with(fields(inner.fields())));
    }

    private Filter filter(Filter filter) {
        return filter == null
                ? null
                : new Filter(
                        term(filter.condition()), filter.segment(), filter.scope(), filter.member(), filter.read());
    }

    private PropertyPath path(PropertyPath path) {
        return path != null && path.root() == from ? path.from(to) : path;
    }

    /** The expression, about the other node. */
    public Term term(Term term) {
        if (from == to) {
            return term;
        } else if (term instanceof Term.Path path) {
            return new Term.Path(path(path.path()));
        } else if (term instanceof Term.Binary binary) {
            return new Term.Binary(binary.operator(), term(binary.left()), term(binary.right()));
        } else if (term instanceof Term.In in) {
            return new Term.In(in.negated(), term(in.value()), terms(in.members()));
        } else if (term instanceof Term.Not not) {
            return new Term.Not(term(not.condition()));
        } else if (term instanceof Term.Call call) {
            return new Term.Call(call.name(), terms(call.arguments()));
        } else if (term instanceof Term.Aggregate aggregate) {
            return new Term.Aggregate(aggregate.name(), term(aggregate.argument()));
        } else if (term instanceof Term.Quantifier set) {
            return new Term.Quantifier(
                    path(set.path()),
                    set.castTo(),
                    set.memberShape(),
                    set.member(),
                    term(set.predicate()),
                    set.negated());
        } else if (term instanceof Term.Chain chain) {
            return new Term.Chain(chain.operator(), term(chain.left()), term(chain.right()));
        }
        return term;
    }

    private List<Term> terms(List<Term> terms) {
        return terms.stream().map(this::term).toList();
    }
}
