package cm.linked.query;

import cm.linked.ontology.Xsd;
import cm.linked.wire.SelectModel.Field;
import cm.linked.wire.Term;
import java.util.List;

/** Something with a value: a literal property, or what is computed from one. */
public abstract class Expression extends Selection.Item {

    private final Term computed;
    final Route route;

    Expression(Term term) {
        this.computed = term;
        this.route = null;
    }

    Expression(Route route) {
        this.computed = null;
        this.route = route;
    }

    /** The value, to compute with. */
    Term term() {
        return route == null ? computed : route.term();
    }

    /** Whether there is a value. */
    public final BooleanExpression isDefined() {
        return new BooleanExpression(call("BOUND"));
    }

    /** Whether there is no value. */
    public final BooleanExpression isNotDefined() {
        return new BooleanExpression(new Term.Not(call("BOUND")));
    }

    /** The value as a string, whatever its type. */
    public final StringExpression str() {
        return new StringExpression(call("STR"));
    }

    /** Whether the value is a node with an IRI. */
    public final BooleanExpression isIri() {
        return new BooleanExpression(call("isIRI"));
    }

    /** Whether the value is a node without an IRI. */
    public final BooleanExpression isBlank() {
        return new BooleanExpression(call("isBlank"));
    }

    /** Whether the value is a literal. */
    public final BooleanExpression isLiteral() {
        return new BooleanExpression(call("isLiteral"));
    }

    /** Whether the value is a number. */
    public final BooleanExpression isNumeric() {
        return new BooleanExpression(call("isNumeric"));
    }

    /** The language of a string, {@code ""} when it has none. */
    public final StringExpression lang() {
        return new StringExpression(call("LANG"));
    }

    /** The IRI of the datatype of the value. */
    public final AnyExpression datatype() {
        return new AnyExpression(call("DATATYPE"));
    }

    /** The value as an IRI. */
    public final AnyExpression iri() {
        return new AnyExpression(call("IRI"));
    }

    /** The MD5 hash of the value, in hexadecimal digits. */
    public final StringExpression md5() {
        return new StringExpression(call("MD5"));
    }

    /** The SHA-256 hash of the value, in hexadecimal digits. */
    public final StringExpression sha256() {
        return new StringExpression(call("SHA256"));
    }

    /** The SHA-512 hash of the value, in hexadecimal digits. */
    public final StringExpression sha512() {
        return new StringExpression(call("SHA512"));
    }

    /** The number of different values among all results, or in each group. */
    public final NumberExpression countDistinct() {
        return new NumberExpression(new Term.Aggregate("count", term()));
    }

    @Override
    Field toField() {
        if (route != null) {
            return route.field();
        }
        return Field.computed(term());
    }

    /** The comparison that {@code eq} stands for. An extension may have one of its own for the datatype of a property. */
    final BooleanExpression equalTo(Term other) {
        String own = equality();
        return new BooleanExpression(own == null ? binary("=", other) : call(own, other));
    }

    /** The function of an extension that compares values as this one, or {@code null}. */
    String equality() {
        String datatype = route == null || route.path.last() == null
                ? null
                : route.path.last().datatype();
        return datatype == null || datatype.startsWith(Xsd.NAMESPACE) ? null : QueryExtension.equality(datatype);
    }

    final Term call(String name, Term... arguments) {
        return call(name, List.of(arguments));
    }

    final Term call(String name, List<Term> arguments) {
        List<Term> all = new java.util.ArrayList<>(List.of(term()));
        all.addAll(arguments);
        return new Term.Call(name, all);
    }

    final Term binary(String operator, Term right) {
        return new Term.Binary(operator, term(), right);
    }
}
