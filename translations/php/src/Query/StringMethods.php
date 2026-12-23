<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;
use Linked\Model\Operation;
use Linked\Node;

/** @internal */
trait StringMethods
{
    public function concat(string|int|float|bool|\DateTimeInterface|\BackedEnum|Node|Operand ...$others): StringExpression
    {
        if ($others === []) {
            throw new QueryException(\sprintf('%s needs something to append.', $this->method('concat')));
        }

        return new StringExpression($this->operation('CONCAT', 'concat', ...$others));
    }

    public function contains(string|Operand $part): BooleanExpression
    {
        return new BooleanExpression($this->operation('CONTAINS', 'contains', $part));
    }

    public function startsWith(string|Operand $prefix): BooleanExpression
    {
        return new BooleanExpression($this->operation('STRSTARTS', 'startsWith', $prefix));
    }

    public function endsWith(string|Operand $suffix): BooleanExpression
    {
        return new BooleanExpression($this->operation('STRENDS', 'endsWith', $suffix));
    }

    /** @param int $start the first character is 1, as in SPARQL */
    public function substr(int $start, ?int $length = null): StringExpression
    {
        return new StringExpression($length === null
            ? $this->operation('SUBSTR', 'substr', $start)
            : $this->operation('SUBSTR', 'substr', $start, $length));
    }

    /** What comes before the first occurrence. */
    public function before(string|Operand $separator): StringExpression
    {
        return new StringExpression($this->operation('STRBEFORE', 'before', $separator));
    }

    /** What comes after the first occurrence. */
    public function after(string|Operand $separator): StringExpression
    {
        return new StringExpression($this->operation('STRAFTER', 'after', $separator));
    }

    /**
     * @param string $pattern a regular expression, without delimiters
     * @param string $flags   any of `i`, `m`, `s`
     */
    public function replace(string $pattern, string $replacement, string $flags = ''): StringExpression
    {
        return new StringExpression($this->operation('REPLACE', 'replace', $pattern, $replacement, ...$this->flags('replace', $flags)));
    }

    /**
     * @param string $pattern a regular expression, without delimiters
     * @param string $flags   any of `i`, `m`, `s`
     */
    public function matches(string $pattern, string $flags = ''): BooleanExpression
    {
        return new BooleanExpression($this->operation('REGEX', 'matches', $pattern, ...$this->flags('matches', $flags)));
    }

    public function upper(): StringExpression
    {
        return new StringExpression($this->operation('UCASE', 'upper'));
    }

    public function lower(): StringExpression
    {
        return new StringExpression($this->operation('LCASE', 'lower'));
    }

    /** The number of characters. */
    public function length(): NumberExpression
    {
        return new NumberExpression($this->operation('STRLEN', 'length'));
    }

    public function encodeForUri(): StringExpression
    {
        return new StringExpression($this->operation('ENCODE_FOR_URI', 'encodeForUri'));
    }

    abstract protected function operation(string $operation, string $method, mixed ...$arguments): Operation;

    abstract protected function method(string $name): string;

    /** @return list<string> */
    private function flags(string $method, string $flags): array
    {
        if (strspn($flags, 'ims') !== \strlen($flags)) {
            throw new QueryException(\sprintf('%s knows the flags i, m and s; it got "%s".', $this->method($method), $flags));
        }

        return $flags === '' ? [] : [$flags];
    }
}
