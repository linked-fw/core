package cm.linked.query;

import cm.linked.Ref;
import cm.linked.wire.SelectModel.NodeId;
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

    /** Reads the answer to a delete; the ids are {@code null} when it had none. */
    static DeleteResult read(Object answer, List<NodeId> asked) {
        if (!(Answers.entry(answer, "deleted") instanceof List<?> nodes)) {
            throw new AnswerException("deleted", "a list of nodes is needed.");
        }
        List<Ref> deleted =
                nodes.stream().map(node -> Answers.node("deleted", node)).toList();
        DeleteResult result = new DeleteResult(deleted, Answers.count(Answers.entry(answer, "count")));
        if (asked != null && asked.stream().noneMatch(NodeId::context)) {
            result.check(asked);
        }
        return result;
    }

    /** Refuses an answer about other nodes. One that was named twice may be there once. */
    private void check(List<NodeId> asked) {
        for (Ref node : deleted) {
            if (asked.stream().noneMatch(id -> Answers.isSame(id.value(), node.id()))) {
                throw new AnswerException("deleted", node + " was not asked for.");
            }
        }
        for (NodeId id : asked) {
            if (deleted.stream().noneMatch(node -> Answers.isSame(id.value(), node.id()))) {
                throw new AnswerException("deleted", "<" + id.value() + "> was asked for, and is not in it.");
            }
        }
        if (count != deleted.size()) {
            throw new AnswerException("count", count + " is not the number of nodes, which is " + deleted.size() + ".");
        }
    }
}
