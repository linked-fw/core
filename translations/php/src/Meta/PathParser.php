<?php

declare(strict_types=1);

namespace Linked\Meta;

use Linked\Exception\ShapeException;

/**
 * Reads a SPARQL property path.
 *
 * @internal used by {@see PropertyPath::from()}
 */
final class PathParser
{
    private int $position = 0;

    private function __construct(private readonly string $input) {}

    public static function parse(string $input): PropertyPath
    {
        $parser = new self(trim($input));
        $path = $parser->alternative();
        if ($parser->peek() !== '') {
            $parser->fail(\sprintf("unexpected '%s'", $parser->peek()));
        }

        return $path;
    }

    private function alternative(): PropertyPath
    {
        return $this->separated('|', PathOperator::Alternative, $this->sequence(...));
    }

    private function sequence(): PropertyPath
    {
        return $this->separated('/', PathOperator::Sequence, $this->unary(...));
    }

    /** @param \Closure(): PropertyPath $part */
    private function separated(string $separator, PathOperator $operator, \Closure $part): PropertyPath
    {
        $parts = [$part()];
        while ($this->take($separator)) {
            $parts[] = $part();
        }

        return \count($parts) === 1 ? $parts[0] : PropertyPath::of($operator, $parts);
    }

    private function unary(): PropertyPath
    {
        if ($this->take('^')) {
            return PropertyPath::of(PathOperator::Inverse, [$this->unary()]);
        }
        $path = $this->primary();
        foreach (['*' => PathOperator::ZeroOrMore, '+' => PathOperator::OneOrMore, '?' => PathOperator::ZeroOrOne] as $sign => $operator) {
            if ($this->take($sign)) {
                return PropertyPath::of($operator, [$path]);
            }
        }

        return $path;
    }

    private function primary(): PropertyPath
    {
        if ($this->take('(')) {
            $inner = $this->alternative();
            $this->expect(')');

            return $inner;
        }

        return $this->take('!') ? $this->negated() : $this->property();
    }

    private function negated(): PropertyPath
    {
        if (!$this->take('(')) {
            return PropertyPath::of(PathOperator::Negated, [$this->negatedItem()]);
        }
        $items = [$this->negatedItem()];
        while ($this->take('|')) {
            $items[] = $this->negatedItem();
        }
        $this->expect(')');

        return PropertyPath::of(PathOperator::Negated, $items);
    }

    private function negatedItem(): PropertyPath
    {
        return $this->take('^') ? PropertyPath::of(PathOperator::Inverse, [$this->property()]) : $this->property();
    }

    private function property(): PropertyPath
    {
        if ($this->take('<')) {
            $length = strcspn($this->input, '>', $this->position);
            $iri = substr($this->input, $this->position, $length);
            $this->position += $length;
            $this->expect('>');

            return str_contains($iri, '://') ? PropertyPath::name($iri) : PropertyPath::iri($iri);
        }
        $this->peek();
        $length = strcspn($this->input, "/|*+?()^! \t\n\r", $this->position);
        if ($length === 0) {
            $this->fail('expected an IRI or a prefixed name');
        }
        $name = substr($this->input, $this->position, $length);
        $this->position += $length;

        return PropertyPath::name($name);
    }

    /** The next character that is no white space, '' at the end. */
    private function peek(): string
    {
        $this->position += strspn($this->input, " \t\n\r", $this->position);

        return substr($this->input, $this->position, 1);
    }

    private function take(string $character): bool
    {
        if ($this->peek() !== $character) {
            return false;
        }
        ++$this->position;

        return true;
    }

    private function expect(string $character): void
    {
        if (!$this->take($character)) {
            $this->fail(\sprintf("expected '%s'", $character));
        }
    }

    private function fail(string $problem): never
    {
        throw new ShapeException(\sprintf('Cannot read the property path "%s": %s at position %d.', $this->input, $problem, $this->position));
    }
}
