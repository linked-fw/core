package cm.linked.query;

import java.util.List;

/**
 * What the answer to a write has for a relation that nodes were added to or taken away from: {@code (Changed)
 * row.get("friends")}. It says what was asked for. What the relation holds now, only a read tells.
 *
 * @param added the nodes that were given to add, as rows
 * @param removed the nodes that were given to take away, as rows
 */
public record Changed(List<?> added, List<?> removed) {

    /** Copies the lists. */
    public Changed {
        added = List.copyOf(added);
        removed = List.copyOf(removed);
    }
}
