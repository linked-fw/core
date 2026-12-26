package cm.linked.query;

import cm.linked.Ref;
import cm.linked.shape.RdfListCell_;
import cm.linked.wire.DebugText;
import java.util.List;

/**
 * Spells out a linked list cell by cell, for a relation that is not declared as a list. A property of type {@link List}
 * needs none of this: set its members.
 */
public final class RdfList {

    /** The empty list, which also ends every other. */
    public static final Ref NIL = Ref.of("http://www.w3.org/1999/02/22-rdf-syntax-ns#nil");

    private RdfList() {}

    /** A list of literals, references and descriptions; whoever runs the query makes up ids for its cells. */
    public static NodeValue of(Object... members) {
        return cells(null, members);
    }

    /** A list whose cells have the ids {@code <base>.0}, {@code <base>.1} and so on. */
    public static NodeValue at(String base, Object... members) {
        return cells(DebugText.fixed(Checks.given(base, "The base of the ids"), "The base of the ids"), members);
    }

    private static NodeValue cells(String base, Object... members) {
        Checks.given(members, "The members");
        NodeValue list = NIL;
        for (int i = members.length - 1; i >= 0; i--) {
            RdfListCell_.Data cell = RdfListCell_.data().first(members[i]).rest(list);
            list = base == null ? cell : cell.withId(base + "." + i);
        }
        return list;
    }
}
