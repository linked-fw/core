<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Dataset;
use Linked\Encoding\SelectEncoder;
use Linked\Exception\QueryException;
use Linked\Exception\ResultException;
use Linked\Json\JsonObject;
use Linked\Meta\NodeShape;
use Linked\Model\SelectQuery;
use Linked\QueryFeature;
use Linked\Transaction;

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
        SelectEncoder::refuseSharedNodes($select);
        $this->query = clone $select;
        $this->query->fields = $this->query->orderBy = null;
        $this->query->preloads = [];
    }

    public function exec(Dataset|Transaction|null $to = null): int
    {
        if ($this->query->hasNoSubject()) {
            return 0;
        }
        $answer = $this->send($to);

        return \is_int($answer) && $answer >= 0 ? $answer : throw new ResultException(\sprintf('A count is a number of 0 or more. The dataset answered %s.', \is_int($answer) ? $answer : get_debug_type($answer)));
    }

    public function shape(): NodeShape
    {
        return $this->query->shape;
    }

    /** @internal */
    public function sendTo(Dataset $dataset): mixed
    {
        return $dataset->readQuery($this);
    }

    /** @return list<QueryFeature|string> */
    protected function needs(): array
    {
        return SelectEncoder::features($this->query);
    }

    /** @internal */
    protected function encode(): JsonObject
    {
        return SelectEncoder::count($this->query);
    }
}
