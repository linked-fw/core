<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Model\Path;
use Linked\Model\Value;
use Linked\Node;
use Linked\NodeReference;
use Linked\Shape;

/** The node that a group is of, in {@see GroupedSelect::having()}: one of the values of a relation. */
final class GroupNode implements Operand
{
    /** @use ComparesTerms<NodeReference|ContextNode<covariant Shape>|GroupNode> */
    use ComparesTerms;
    use ExplainsMistakes;

    /** @internal */
    public function __construct(private readonly Path $path) {}

    /** @internal */
    public function toValue(): Value
    {
        return $this->path;
    }

    public function __get(string $name): never
    {
        throw new QueryException(\sprintf('A group is of the node, not of its "%s". Group by that as well: \'%1$s\' => $p->%2$s->%1$s.', $name, $this->path->labels()));
    }

    protected function describe(): string
    {
        return \sprintf('the node of the group (%s)', $this->path->last()?->describe() ?? 'the subject');
    }

    protected function method(string $name): string
    {
        return \sprintf('%s() on %s', $name, $this->describe());
    }

    protected function operand(mixed $value, string $method): Value
    {
        if ($value instanceof NodePath) {
            throw new QueryException(\sprintf('%s: a group has no nodes but those it is grouped by. Compare it with a node or a context.', $method));
        }

        return Values::node($value, $method, $this->path->last());
    }
}
