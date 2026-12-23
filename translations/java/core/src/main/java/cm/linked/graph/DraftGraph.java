package cm.linked.graph;

import cm.linked.shape.LinkedShape;

/** The record of a graph that a dataset keeps for drafts. */
@LinkedShape(
        targetClass = "https://linked.cm/ont/core/DraftGraph",
        description = "The registry record of a draft graph a dataset owns. (graph registry, draft graph)")
public interface DraftGraph extends NamedGraph {}
