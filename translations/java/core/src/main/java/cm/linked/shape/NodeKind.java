package cm.linked.shape;

import java.util.EnumSet;
import java.util.List;
import java.util.Set;

/** What values can be: an IRI, a literal, a blank node, or either of two. */
public enum NodeKind {
    /** A node with an IRI. */
    IRI("IRI"),
    /** A literal value. */
    LITERAL("Literal"),
    /** A node without an IRI. */
    BLANK_NODE("BlankNode"),
    /** Any node. */
    BLANK_NODE_OR_IRI("BlankNodeOrIRI"),
    /** A node with an IRI, or a literal. */
    IRI_OR_LITERAL("IRIOrLiteral"),
    /** A node without an IRI, or a literal. */
    BLANK_NODE_OR_LITERAL("BlankNodeOrLiteral");

    private final String iri;

    NodeKind(String name) {
        this.iri = "http://www.w3.org/ns/shacl#" + name;
    }

    /** The IRI in the SHACL vocabulary. */
    public String iri() {
        return iri;
    }

    /** The kind that covers a list of kinds; {@code null} for an empty list. */
    static NodeKind of(List<NodeKind> kinds) {
        Set<NodeKind> all = kinds.isEmpty() ? EnumSet.noneOf(NodeKind.class) : EnumSet.copyOf(kinds);
        if (all.equals(EnumSet.of(BLANK_NODE, IRI))) {
            return BLANK_NODE_OR_IRI;
        }
        if (all.equals(EnumSet.of(LITERAL, IRI))) {
            return IRI_OR_LITERAL;
        }
        if (all.equals(EnumSet.of(LITERAL, BLANK_NODE))) {
            return BLANK_NODE_OR_LITERAL;
        }
        return kinds.isEmpty() ? null : kinds.get(0);
    }

    /** The single kinds this one allows. */
    Set<NodeKind> parts() {
        return switch (this) {
            case IRI, LITERAL, BLANK_NODE -> EnumSet.of(this);
            case BLANK_NODE_OR_IRI -> EnumSet.of(BLANK_NODE, IRI);
            case IRI_OR_LITERAL -> EnumSet.of(IRI, LITERAL);
            case BLANK_NODE_OR_LITERAL -> EnumSet.of(BLANK_NODE, LITERAL);
        };
    }
}
