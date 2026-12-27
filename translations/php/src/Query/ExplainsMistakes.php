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
            if (!$candidate->isStatic() && !str_starts_with($candidate->name, '__') && !str_starts_with($candidate->name, 'to') && $candidate->name !== 'getIterator') {
                $available[] = $candidate->name . '()';
            }
        }

        throw new QueryException(\sprintf('%s has no method %s(). It has: %s.%s', ucfirst($this->describe()), $method, $available === [] ? 'none' : implode(', ', $available), $this->otherName($method) ?? $this->advise($method)));
    }

    /** The names that other libraries have for the methods here; core has the long ones as well. */
    private const OTHER_NAMES = [
        'eq' => 'equals', 'is' => 'equals', 'neq' => 'notEquals', 'ne' => 'notEquals', 'in' => 'oneOf', 'notIn' => 'notOneOf',
        'greaterThan' => 'gt', 'greaterThanOrEqual' => 'gte', 'lessThan' => 'lt', 'lessThanOrEqual' => 'lte',
        'count' => 'size', 'length' => 'strlen', 'toUpper' => 'ucase', 'toLower' => 'lcase', 'like' => 'matches',
        'isNull' => 'isNotDefined', 'isNotNull' => 'isDefined', 'any' => 'some', 'all' => 'every', 'as' => 'sharedAs',
    ];

    /** How else to do what a method that is not there was meant for; starts with a space. */
    protected function advise(string $method): string
    {
        return '';
    }

    private function otherName(string $method): ?string
    {
        $other = self::OTHER_NAMES[$method] ?? null;

        return $other !== null && method_exists($this, $other) ? \sprintf(' Write %s().', $other) : null;
    }

    /** @internal */
    public function getIterator(): never
    {
        throw new QueryException(\sprintf('%s cannot be looped over: a query only describes what to read. %s', ucfirst($this->describe()), $this->insteadOfLoop()));
    }

    /** What to write instead of a loop. */
    protected function insteadOfLoop(): string
    {
        return 'Say what each node has to give with ->select(…), or which condition one has to meet with ->some(…).';
    }

    public function __set(string $name, mixed $value): never
    {
        throw new QueryException(\sprintf('%s is read in a query; "%s" cannot be set on it.', ucfirst($this->describe()), $name));
    }
}
