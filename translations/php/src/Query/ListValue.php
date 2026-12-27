<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Model\Field;
use Linked\Model\Path;
use Linked\Model\PathField;

/** An ordered list. It is selected as a whole, its members in order; a query cannot look inside. */
final class ListValue implements Selectable
{
    /** @internal */
    public function __construct(private readonly Path $path) {}

    /** @internal */
    public function toField(): Field
    {
        return new PathField($this->path);
    }

    /** @param list<mixed> $arguments */
    public function __call(string $name, array $arguments): never
    {
        $this->refuse($name . '()');
    }

    /** @internal */
    public function getIterator(): never
    {
        $this->refuse('loop');
    }

    public function __get(string $name): never
    {
        $this->refuse('"' . $name . '"');
    }

    private function refuse(string $what): never
    {
        throw new QueryException(\sprintf(
            '%s is an ordered list, which is read as a whole: a query has no %s for it. Select the list, and work with its members in the result.',
            $this->path->last()?->describe(),
            $what,
        ));
    }
}
