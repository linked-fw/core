<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;

/**
 * Says what there is, when something is asked for that is not there.
 *
 * @internal
 */
trait ExplainsMistakes
{
    /** What messages call it: `Person.name, a string`. */
    abstract protected function describe(): string;

    /** @param list<mixed> $arguments */
    public function __call(string $method, array $arguments): never
    {
        $available = [];
        foreach ((new \ReflectionClass($this))->getMethods(\ReflectionMethod::IS_PUBLIC) as $candidate) {
            if (!$candidate->isStatic() && !str_starts_with($candidate->name, '__') && !str_starts_with($candidate->name, 'to')) {
                $available[] = $candidate->name . '()';
            }
        }

        throw new QueryException(\sprintf('%s has no method %s(). It has: %s.', ucfirst($this->describe()), $method, $available === [] ? 'none' : implode(', ', $available)));
    }

    public function __set(string $name, mixed $value): never
    {
        throw new QueryException(\sprintf('%s is read in a query; "%s" cannot be set on it.', ucfirst($this->describe()), $name));
    }
}
