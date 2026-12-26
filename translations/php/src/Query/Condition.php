<?php

declare(strict_types=1);

namespace Linked\Query;

/** What `where`, `some`, `minus` and the like take: something that is true or false of a node. */
interface Condition
{
    /** @internal */
    public function toCondition(): \Linked\Model\Condition;
}
