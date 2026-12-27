<?php

declare(strict_types=1);

namespace Linked;

use Linked\Query\Query;

/** A dataset that takes queries on whole graphs: those of `DraftGraph::create()` and the like. */
interface GraphDataset extends Dataset
{
    /** Gives what became of the graph: `{graph, changed, contentHash?, modified?}`. */
    public function graphQuery(Query $query): mixed;
}
