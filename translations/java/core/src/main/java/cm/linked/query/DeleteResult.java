package cm.linked.query;

import cm.linked.Ref;
import java.util.List;

/**
 * What a delete is answered with.
 *
 * <p>A delete by ids gives back the ids that were asked for, also those of nodes that were not there. A delete of every
 * node, or of those that meet a condition, is not told what it deleted: it gives no ids and the count 0.
 *
 * @param deleted the nodes that are gone
 * @param count how many they are
 */
public record DeleteResult(List<Ref> deleted, long count) {

    /** Copies the list. */
    public DeleteResult {
        deleted = List.copyOf(deleted);
    }

    static DeleteResult read(Object answer) {
        if (!(Answers.entry(answer, "deleted") instanceof List<?> nodes)) {
            throw new AnswerException("deleted", "a list of nodes is needed.");
        }
        List<Ref> deleted =
                nodes.stream().map(node -> Answers.node("deleted", node)).toList();
        return new DeleteResult(deleted, Answers.count(Answers.entry(answer, "count")));
    }
}
