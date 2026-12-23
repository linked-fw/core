<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Dataset;
use Linked\Encoding\SelectEncoder;
use Linked\Exception\QueryException;
use Linked\Json\JsonObject;
use Linked\Model\SelectQuery;

/** The question how many nodes there are; made with {@see Select::toCount()}. */
final class CountQuery extends Query
{
    use ReadsNodes;

    /** @internal */
    public function __construct(SelectQuery $select)
    {
        if ($select->shape->isRoot()) {
            throw new QueryException('Shape::count() would count every node of every type. Count the nodes of a shape: Person::count().');
        }
        $this->query = $select;
    }

    public function exec(?Dataset $dataset = null): int
    {
        if ($this->query->hasNoSubject()) {
            return 0;
        }
        $answer = $this->send($dataset);

        return \is_int($answer) && $answer >= 0 ? $answer : throw new QueryException(\sprintf('The dataset answered a count with %s.', get_debug_type($answer)));
    }

    /** @internal */
    protected function encode(): JsonObject
    {
        return SelectEncoder::count($this->query);
    }
}
