package cm.linked.query;

import cm.linked.Ref;

/**
 * One triple, as it is stored.
 *
 * @param subject the node it is about
 * @param predicate the predicate
 * @param object the node or the literal it gives
 * @param graph the graph it is in, or {@code null} for the default one
 */
public record Triple(Ref subject, Ref predicate, Term object, Ref graph) {

    /** What a triple can end in: a {@link Node} or a {@link Literal}. */
    public sealed interface Term {}

    /**
     * A node.
     *
     * @param ref the node; the id of a blank one starts with {@code _:}
     */
    public record Node(Ref ref) implements Term {}

    /**
     * A literal.
     *
     * @param value its text
     * @param datatype its datatype, such as {@code xsd:string}
     * @param language its language, or {@code null}
     */
    public record Literal(String value, Ref datatype, String language) implements Term {}

    static Triple read(Object answer) {
        Object graph = Answers.entry(answer, "graph");
        return new Triple(
                Answers.node("subject", Answers.entry(answer, "subject")),
                Answers.node("predicate", Answers.entry(answer, "predicate")),
                term(Answers.entry(answer, "object")),
                graph == null ? null : Answers.node("graph", graph));
    }

    private static Term term(Object object) {
        if (object == null || Answers.entry(object, "value") == null) {
            return new Node(Answers.node("object", object));
        }
        Object language = Answers.entry(object, "language");
        if (Answers.entry(object, "value") instanceof String value
                && (language == null || language instanceof String)) {
            return new Literal(value, Answers.node("datatype", Answers.entry(object, "datatype")), (String) language);
        }
        throw new AnswerException("object", "a node or a literal is needed.");
    }
}
