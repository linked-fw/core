<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Model\Path;
use Linked\Model\PathField;

/**
 * Paths of a selection that have to end at the same node or value.
 *
 * @internal
 */
trait SharesNodes
{
    /**
     * Gives the end of this path a name. A node is only in the answer when all paths with that name have a value in common
     * there: `[$p->friends->hobby->sharedAs('hobby'), $p->hobby->sharedAs('hobby')]` gives who has the hobby of a friend.
     *
     * It says so for what is selected, sub-selects included; in a condition, an order or a computed value it says nothing.
     */
    public function sharedAs(string $name): static
    {
        return $this->ending($name, $this->method('sharedAs'));
    }

    /**
     * The same, with the name that another path has.
     *
     * @param Selectable $other what `sharedAs()` gave
     */
    public function sharedWith(Selectable $other): static
    {
        $method = $this->method('sharedWith');
        $field = $other->toField();
        $shared = $field instanceof PathField && !$field->isCount && $field->path->endsShared() ? $field->path->shared : null;

        return $this->ending($shared->name ?? throw new QueryException(\sprintf(
            '%s needs a path with a name: $hobby = $p->bestFriend->hobby->sharedAs(\'hobby\'), and then $p->hobby->sharedWith($hobby).',
            $method,
        )), $method);
    }

    /** @return Path|null null of what is computed */
    abstract protected function sharedPath(): ?Path;

    abstract protected function withSharedPath(Path $path): static;

    abstract protected function method(string $name): string;

    private function ending(string $name, string $method): static
    {
        $path = $this->sharedPath() ?? throw new QueryException($method . ': only a property has an end to share, not what is computed.');
        if ($path->segments === []) {
            throw new QueryException($method . ': it names the end of a path, and the node of the query has none.');
        }
        if ($name === '') {
            throw new QueryException($method . ' needs a name: the paths with one name end at the same node.');
        }

        return $this->withSharedPath($path->endingAs($name));
    }
}
