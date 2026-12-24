<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Dataset;
use Linked\Encoding\SelectEncoder;
use Linked\Exception\QueryException;
use Linked\Json\JsonObject;
use Linked\Model\SelectQuery;
use Linked\Node;
use Linked\NodeReference;
use Linked\Shape;

/** The question whether there is such a node; made with {@see Select::toAsk()}. */
final class AskQuery extends Query
{
    use ReadsNodes;

    /** @internal */
    public function __construct(SelectQuery $select)
    {
        $this->query = $select;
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

    public function exec(?Dataset $dataset = null): bool
    {
        if ($this->query->hasNoSubject()) {
            return false;
        }
        $answer = $this->send($dataset);

        return \is_bool($answer) ? $answer : throw new QueryException(\sprintf('The dataset answered a question with %s.', get_debug_type($answer)));
    }

    /** @internal */
    protected function encode(): JsonObject
    {
        return SelectEncoder::ask($this->query);
    }
}
