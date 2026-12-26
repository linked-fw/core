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
use Linked\Node;
use Linked\NodeReference;
use Linked\QueryFeature;
use Linked\Shape;
use Linked\Transaction;

/** The question whether there is such a node; made with {@see Select::toAsk()}. */
final class AskQuery extends Query
{
    use ReadsNodes;

    /** @internal */
    public function __construct(SelectQuery $select)
    {
        SelectEncoder::refuseSharedNodes($select);
        $this->query = clone $select;
        $this->query->fields = $this->query->orderBy = null;
        $this->query->preloads = [];
    }

    /**
     * Whether a node is there, of whatever type.
     *
     * @param NodeReference|ContextNode<covariant Shape>|string|null $node
     */
    public static function forNode(NodeReference|ContextNode|string|null $node): self
    {
        return Select::of(Shape::class)->for($node)->toAsk();
    }

    public function exec(Dataset|Transaction|null $to = null): bool
    {
        if ($this->query->hasNoSubject()) {
            return false;
        }

        return self::read($this->send($to));
    }

    /** @internal */
    public static function read(mixed $answer): bool
    {
        return \is_bool($answer) ? $answer : throw new ResultException(\sprintf('A question is answered with true or false. The dataset answered %s.', get_debug_type($answer)));
    }

    public function shape(): ?NodeShape
    {
        return $this->query->shape->isRoot() ? null : $this->query->shape;
    }

    /** @internal */
    public function sendTo(Dataset $dataset): bool
    {
        if (!\in_array(QueryFeature::Ask, $dataset->supports(), true)) {
            $rows = $dataset->readQuery($this->asSelect());

            return \is_array($rows) || $rows === null
                ? $rows !== null && $rows !== []
                : throw new ResultException(\sprintf('A question sent as a select of one node is answered with rows. The dataset answered %s.', get_debug_type($rows)));
        }
        $answer = $dataset->readQuery($this);

        return \is_bool($answer) ? $answer : throw new ResultException(\sprintf('A question is answered with true or false. The dataset answered %s.', get_debug_type($answer)));
    }

    /** @return list<QueryFeature|string> */
    protected function needs(): array
    {
        return SelectEncoder::features($this->query);
    }

    /** For a dataset that answers no questions: is there one such node? */
    private function asSelect(): Query
    {
        $shape = $this->shape() ?? throw new QueryException('This dataset answers no questions, and one about a node of any shape cannot be sent as a select. Ask it of a shape: Person::exists($node).');
        $query = clone $this->query;
        $query->fields = $query->orderBy = $query->offset = null;
        $query->preloads = [];
        $query->limit = 1;
        $query->isOne = $query->subject !== null;

        return $this->sharingTransaction(Select::ofQuery($shape, $query));
    }

    /** @internal */
    protected function encode(): JsonObject
    {
        return SelectEncoder::ask($this->query);
    }
}
