<?php

declare(strict_types=1);

namespace Linked\Graph;

use Linked\Dataset;
use Linked\Dispatch;
use Linked\Exception\GraphQueryException;
use Linked\Exception\QueryException;
use Linked\GraphDataset;

/**
 * What the queries on whole graphs do in another way than those on nodes.
 *
 * @internal
 */
trait WholeGraph
{
    /** @internal */
    public function sendTo(Dataset $dataset): mixed
    {
        return $dataset instanceof GraphDataset ? $dataset->graphQuery($this) : throw new GraphQueryException(
            \sprintf('%s does not take queries on whole graphs: it is no GraphDataset.', Dispatch::nameOf($dataset)),
            'unsupported-query-kind',
            $this->graph(),
        );
    }

    /** @internal */
    public function refuseTransaction(): never
    {
        throw new QueryException('A query on a whole graph does not run in a transaction. Send it with exec() or exec($dataset).');
    }

    /** The name of the graph it is about. */
    private function graph(): string
    {
        $name = $this->encode()->members['graph'] ?? null;

        return \is_string($name) ? $name : '';
    }
}
