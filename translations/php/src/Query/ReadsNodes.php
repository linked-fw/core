<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Model\SelectQuery;
use Linked\NodeReference;

/**
 * What the reading queries share: a model of which each has its own copy.
 *
 * @internal
 */
trait ReadsNodes
{
    protected SelectQuery $query;

    /** The graphs to read, by their full IRIs, instead of the shape's own. Replaces earlier ones. */
    public function from(string|NodeReference ...$graphs): static
    {
        $names = GraphNames::of($graphs);

        return $this->with(static function (SelectQuery $query) use ($names): void {
            $query->graphs = $names;
        });
    }

    /** @internal */
    protected function refuseWrongAnswer(): void
    {
        Unsaid::refuse($this->query);
    }

    /** @param \Closure(SelectQuery): void $change */
    private function with(\Closure $change): static
    {
        $next = clone $this;
        $next->query = clone $this->query;
        $change($next->query);

        return $next;
    }
}
