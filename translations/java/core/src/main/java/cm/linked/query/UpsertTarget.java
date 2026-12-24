package cm.linked.query;

import cm.linked.shape.ShapeDefinition;
import cm.linked.wire.MutationModel;
import cm.linked.wire.MutationModel.Data;

/** An upsert that still needs to know which node it is for. It is always for one, as only a known node can be created. */
public final class UpsertTarget {

    private final ShapeDefinition shape;
    private final Data.Description changes;

    UpsertTarget(ShapeDefinition shape, NodeData<?> changes) {
        this.shape = shape;
        this.changes = DataTerms.partial(Checks.given(changes, "The data"));
    }

    /** Changes this node, or creates it. */
    public Update forId(NodeReference id) {
        return new Update(new MutationModel(
                "upsert", shape, "for", changes, Ids.target(Checks.given(id, "The id")), null, false, null, null));
    }

    /** Changes this node, or creates it; the id is a full IRI or a prefixed name. */
    public Update forId(String id) {
        return forId(Ids.reference(id));
    }
}
