<?php

declare(strict_types=1);

namespace Linked\Meta;

use Linked\Attribute\Property;
use Linked\Exception\ShapeException;
use Linked\Exception\UnknownPrefixException;
use Linked\NodeReference;
use Linked\Prefix;

/**
 * The RDF path of a property: one property, or a SPARQL property path.
 *
 * @phpstan-type PathValue string|array<string, mixed>
 */
final readonly class PropertyPath
{
    private const BASE = 'A-Za-z\x{00C0}-\x{00D6}\x{00D8}-\x{00F6}\x{00F8}-\x{02FF}\x{0370}-\x{037D}\x{037F}-\x{1FFF}'
        . '\x{200C}-\x{200D}\x{2070}-\x{218F}\x{2C00}-\x{2FEF}\x{3001}-\x{D7FF}\x{F900}-\x{FDCF}\x{FDF0}-\x{FFFD}\x{10000}-\x{EFFFF}';
    private const NAME = self::BASE . '_\-0-9\x{00B7}\x{0300}-\x{036F}\x{203F}-\x{2040}';
    private const PREFIXED_NAME = '/^(?:[' . self::BASE . '](?:[' . self::NAME . '.]*[' . self::NAME . '])?)?:'
        . '(?:(?:[' . self::BASE . '_:0-9]|%[0-9A-Fa-f]{2})(?:(?:[' . self::NAME . '.:]|%[0-9A-Fa-f]{2})*(?:[' . self::NAME . ':]|%[0-9A-Fa-f]{2}))?)?$/Du';

    /**
     * @param string     $term  the IRI or the name as written, for a single property
     * @param list<self> $steps what the operator works on
     */
    private function __construct(
        public PathOperator $operator,
        public string $term = '',
        public array $steps = [],
    ) {}

    /** One property by its IRI. */
    public static function iri(string $iri): self
    {
        if ($iri === '' || !Iri::isSafe($iri)) {
            throw self::invalid($iri, 'its IRI is empty or not safe to write');
        }

        return new self(PathOperator::Iri, $iri);
    }

    /** One property as it is written: a prefixed name or a full IRI. */
    public static function name(string $name): self
    {
        if (preg_match(self::PREFIXED_NAME, $name) !== 1 && !(self::isBareIri($name) && Iri::isSafe($name))) {
            throw self::invalid($name, 'it must be one prefixed name or one absolute IRI');
        }

        return new self(PathOperator::Name, $name);
    }

    /** @param non-empty-list<self> $steps */
    public static function of(PathOperator $operator, array $steps): self
    {
        return new self($operator, steps: $steps);
    }

    /** @param string|NodeReference|array<mixed> $input as {@see Property} takes it */
    public static function from(string|NodeReference|array $input): self
    {
        if ($input instanceof NodeReference) {
            return self::iri($input->iri());
        }
        if (\is_string($input)) {
            return self::isBareIri($input) || strpbrk($input, '/|^*+?()!<') === false
                ? self::name($input)
                : PathParser::parse($input);
        }
        if ($input === []) {
            throw self::invalid('[]', 'the path is empty');
        }
        if (array_is_list($input)) {
            $steps = self::fromEach($input);

            return \count($steps) === 1 ? $steps[0] : self::of(PathOperator::Sequence, $steps);
        }
        $key = array_key_first($input);
        $operator = \count($input) === 1 && \is_string($key) ? PathOperator::tryFrom($key) : null;
        if ($operator === null || $operator === PathOperator::Name) {
            throw self::invalid(implode(', ', array_keys($input)), 'an array is a list of steps, or one of `seq`, `alt`, `inv`, `zeroOrMore`, `oneOrMore`, `zeroOrOne` and `negatedPropertySet` with its operand');
        }
        $operand = $input[$key];
        if ($operator === PathOperator::Iri) {
            return self::iri(\is_string($operand) ? $operand : '');
        }
        if (!$operator->takesList()) {
            return self::of($operator, [self::fromOne($operand)]);
        }
        if (!\is_array($operand) || $operand === [] || !array_is_list($operand)) {
            throw self::invalid($operator->value, 'it needs a non-empty list');
        }

        return self::of($operator, self::fromEach($operand));
    }

    /**
     * @param non-empty-list<mixed> $items
     *
     * @return non-empty-list<self>
     */
    private static function fromEach(array $items): array
    {
        return array_map(self::fromOne(...), $items);
    }

    private static function fromOne(mixed $step): self
    {
        return \is_string($step) || \is_array($step) || $step instanceof NodeReference
            ? self::from($step)
            : throw self::invalid(get_debug_type($step), 'it is not a path step');
    }

    /**
     * The path as metadata holds it: a string as given, `{id}`, or one key with the operand.
     *
     * @return PathValue
     */
    public function toValue(): string|array
    {
        return match (true) {
            $this->operator === PathOperator::Name => $this->term,
            $this->operator === PathOperator::Iri => ['id' => $this->term],
            $this->operator->takesList() => [$this->operator->value => array_map(static fn(self $s) => $s->toValue(), $this->steps)],
            default => [$this->operator->value => $this->steps[0]->toValue()],
        };
    }

    /**
     * The IRI of a single property, by the prefixes the application has now.
     *
     * @throws UnknownPrefixException
     */
    public function toIri(): string
    {
        return $this->operator === PathOperator::Name ? Prefix::toFull($this->term) : $this->term;
    }

    /** Whether both say the same path, however their IRIs are written. */
    public function equals(self $other): bool
    {
        return $this->canonical() === $other->canonical();
    }

    /** The path with full IRIs, to compare and to show. */
    public function canonical(): string
    {
        $steps = array_map(static fn(self $s) => $s->canonical(), $this->steps);

        return match ($this->operator) {
            PathOperator::Iri => $this->term,
            PathOperator::Name => Prefix::expand($this->term),
            PathOperator::Sequence => '(' . implode('/', $steps) . ')',
            PathOperator::Alternative => '(' . implode('|', $steps) . ')',
            PathOperator::Inverse => '^' . $steps[0],
            PathOperator::ZeroOrMore => $steps[0] . '*',
            PathOperator::OneOrMore => $steps[0] . '+',
            PathOperator::ZeroOrOne => $steps[0] . '?',
            PathOperator::Negated => '!(' . implode('|', $steps) . ')',
        };
    }

    private static function isBareIri(string $value): bool
    {
        if (preg_match('~^[A-Za-z][A-Za-z0-9+.-]*://~', $value) === 1) {
            return preg_match('/[|^*+?()!<>\s]/', $value) === 0;
        }

        return preg_match('/^[A-Za-z][A-Za-z0-9+.-]*:/', $value) === 1 && strpbrk($value, '/|^*+?()!<') === false;
    }

    private static function invalid(string $step, string $reason): ShapeException
    {
        return new ShapeException(\sprintf(
            'Invalid step "%s" in a property path: %s. A step is a prefixed name (`ex:name`) or an absolute IRI (`https://…`, `<urn:x:name>` or new Node(\'urn:x:name\')).',
            $step,
            $reason,
        ));
    }
}
