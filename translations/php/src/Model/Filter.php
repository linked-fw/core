<?php

declare(strict_types=1);

namespace Linked\Model;

use Linked\Meta\NodeShape;

/** A condition on the values at one segment of a path. */
final readonly class Filter
{
    /**
     * @param int            $index  the number of the segment, from 0
     * @param Scope          $scope  that of the condition
     * @param NodeShape|null $member the shape that the nodes are read as; null of literals
     */
    public function __construct(
        public int $index,
        public Condition $condition,
        public Scope $scope,
        public ?NodeShape $member = null,
    ) {}
}
