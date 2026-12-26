<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\ValidationException;
use Linked\Json\JsonWriter;
use Linked\Meta\NodeKind;
use Linked\Meta\PropertyShape;
use Linked\Model\Cleared;
use Linked\Model\ListValue;
use Linked\Model\Literal;
use Linked\Model\NodeData;
use Linked\Model\NodeId;
use Linked\Model\SetChange;
use Linked\Model\Value;
use Linked\Node;
use Linked\Ontology\Xsd;
use Linked\Text\JavaScriptPattern;
use Linked\TypedLiteral;

/**
 * Checks the data of a mutation against its shape.
 *
 * Computed values and contexts are not known yet and pass. So does what needs more than the data:
 * `class`, `equals`, `disjoint`, `lessThan` and `hasValue` are for the store.
 *
 * @internal
 */
final class Validator
{
    private const TIME = '/^([01]\d|2[0-3]):[0-5]\d:[0-5]\d(\.\d{1,3})?(Z|[+-]([01]\d|2[0-3]):[0-5]\d)?$/D';

    /** @var list<string> */
    private array $violations = [];

    /** @param bool $isComplete whether required properties have to be mentioned, as in a create */
    private function __construct(private readonly bool $isComplete) {}

    public static function check(NodeData $data, bool $isComplete): void
    {
        $validator = new self($isComplete);
        $validator->node($data);
        if ($validator->violations !== []) {
            throw new ValidationException($validator->violations);
        }
    }

    private function node(NodeData $node): void
    {
        $given = [];
        foreach ($node->values as [$property, $value]) {
            $given[$property->label] = true;
            if ($property->deactivated !== true) {
                $this->property($property, $value);
            }
        }
        foreach ($this->isComplete ? $node->shape->allProperties() : [] as $property) {
            if ($property->minCount > 0 && $property->deactivated !== true && !isset($given[$property->label])) {
                $this->violations[] = \sprintf('%s is required, and not given.', $property->describe());
            }
        }
    }

    private function property(PropertyShape $property, Value|NodeData|ListValue|SetChange|Cleared $value): void
    {
        if ($value instanceof Cleared) {
            if ($property->minCount > 0 && !$value->evenIfRequired) {
                $this->violations[] = \sprintf('%s is required, and cannot be cleared with null. Clear::EvenIfRequired does it all the same.', $property->describe());
            }

            return;
        }
        $isAdded = !$value instanceof SetChange || ($value->add ?? []) !== [];
        if ($property->maxCount === 0 && $isAdded && !($value instanceof ListValue && $value->items === [])) {
            $this->violations[] = \sprintf('%s takes no value on this shape: its `maxCount` is 0.', $property->describe());

            return;
        }
        if ($value instanceof SetChange) {
            // How many there will be depends on what is there.
            foreach ($value->add ?? [] as $item) {
                $this->value($property, $item);
            }

            return;
        }
        if ($property->list !== null) {
            return;
        }
        $isComputed = $value instanceof Value && !$value instanceof Literal && !$value instanceof NodeId;
        if ($isComputed) {
            return;
        }
        $values = $value instanceof ListValue ? $value->items : [$value];
        $count = \count($values);
        if ($property->maxCount !== null && $count > $property->maxCount) {
            $this->violations[] = \sprintf('%s has at most %d value(s), not %d.', $property->describe(), $property->maxCount, $count);
        }
        if ($property->minCount !== null && $count < $property->minCount) {
            $this->violations[] = \sprintf('%s has at least %d value(s), not %d.', $property->describe(), $property->minCount, $count);
        }
        foreach ($values as $item) {
            $this->value($property, $item);
        }
    }

    private function value(PropertyShape $property, Value|NodeData $value): void
    {
        $isNode = $value instanceof NodeData || $value instanceof NodeId;
        if (!$isNode && !$value instanceof Literal) {
            return;
        }
        $problem = self::kindProblem($property, $isNode)
            ?? ($value instanceof Literal ? self::literalProblem($property, $value->value) : null)
            ?? self::choiceProblem($property, $value);
        if ($problem !== null) {
            $this->violations[] = $property->describe() . ' ' . $problem;
        }
        if ($value instanceof NodeData) {
            $this->node($value);
        }
    }

    private static function kindProblem(PropertyShape $property, bool $isNode): ?string
    {
        $isRelation = $property->valueShape !== null || $property->class !== null;
        $wantsLiteral = $property->nodeKind === NodeKind::Literal || $property->nodeKind === null && $property->datatype !== null && !$isRelation;
        $wantsNode = $property->nodeKind?->isNode() ?? $isRelation;

        return match (true) {
            $isNode && $wantsLiteral => 'has literals as values, and was given a node.',
            !$isNode && $wantsNode => 'has nodes as values, and was given a literal. Write new Node(\'https://…\'), or an array that describes the node.',
            default => null,
        };
    }

    private static function literalProblem(PropertyShape $property, string|int|float|bool|\DateTimeInterface|TypedLiteral $value): ?string
    {
        if ($value instanceof TypedLiteral && $property->datatype !== null && $property->datatype !== $value->datatype) {
            return \sprintf('has values of the datatype <%s>, and was given one of <%s>.', $property->datatype, $value->datatype);
        }

        return self::datatypeProblem($property->datatype, $value) ?? match (true) {
            // The PHP type says so, also where the shape gives no datatype, or one of its own.
            !$property->literalType->has($value) => \sprintf('takes %s, not %s.', $property->literalType->describe(), self::show($value)),
            \is_int($value), \is_float($value) => self::rangeProblem($property, $value),
            \is_string($value) => self::textProblem($property, $value),
            default => null,
        };
    }

    private static function datatypeProblem(?string $datatype, string|int|float|bool|\DateTimeInterface|TypedLiteral $value): ?string
    {
        $isNumber = \is_int($value) || \is_float($value) && is_finite($value);
        $expected = match (Xsd::tryFrom($datatype ?? '')) {
            Xsd::string => \is_string($value) ? null : 'a string',
            Xsd::boolean => \is_bool($value) ? null : 'true or false',
            Xsd::integer, Xsd::long => \is_int($value) || \is_float($value) && is_finite($value) && floor($value) === $value ? null : 'a whole number',
            Xsd::decimal, Xsd::float, Xsd::double => $isNumber ? null : 'a number',
            Xsd::date, Xsd::dateTime => $value instanceof \DateTimeInterface ? null : 'a DateTimeInterface',
            Xsd::time => \is_string($value) && preg_match(self::TIME, $value) === 1 ? null : 'a time like "14:30:00", "14:30:00.250" or "14:30:00Z"',
            default => null,
        };

        return $expected === null ? null : \sprintf('takes %s, not %s.', $expected, self::show($value));
    }

    private static function rangeProblem(PropertyShape $property, int|float $value): ?string
    {
        $limit = match (true) {
            $property->minInclusive !== null && $value < $property->minInclusive => 'at least ' . $property->minInclusive,
            $property->maxInclusive !== null && $value > $property->maxInclusive => 'at most ' . $property->maxInclusive,
            $property->minExclusive !== null && $value <= $property->minExclusive => 'greater than ' . $property->minExclusive,
            $property->maxExclusive !== null && $value >= $property->maxExclusive => 'less than ' . $property->maxExclusive,
            default => null,
        };

        return $limit === null ? null : \sprintf('must be %s, not %s.', $limit, self::show($value));
    }

    private static function textProblem(PropertyShape $property, string $value): ?string
    {
        $length = self::length($value);

        return match (true) {
            $property->minLength !== null && $length < $property->minLength => \sprintf('must be at least %d character(s) long, not %d.', $property->minLength, $length),
            $property->maxLength !== null && $length > $property->maxLength => \sprintf('must be at most %d character(s) long, not %d.', $property->maxLength, $length),
            $property->pattern !== null && !JavaScriptPattern::of($property->pattern, $property->patternFlags ?? '')->matches($value) => \sprintf('must match /%s/%s; %s does not.', $property->pattern, $property->patternFlags ?? '', self::show($value)),
            default => null,
        };
    }

    /** In UTF-16 units, which is what every implementation counts: an emoji is two. */
    private static function length(string $value): int
    {
        $continuations = preg_match_all('/[\x80-\xBF]/', $value);
        $supplementary = preg_match_all('/[\xF0-\xF7]/', $value);

        return \strlen($value) - (int) $continuations + (int) $supplementary;
    }

    private static function choiceProblem(PropertyShape $property, Value|NodeData $value): ?string
    {
        if ($property->in === null) {
            return null;
        }
        foreach ($property->in as $allowed) {
            if (self::isSame($allowed, $value)) {
                return null;
            }
        }

        return \sprintf('must be one of %s.', implode(', ', array_map(static fn(mixed $allowed) => $allowed instanceof Node ? '<' . $allowed->id . '>' : self::show($allowed), $property->in)));
    }

    private static function isSame(string|int|float|bool|Node $allowed, Value|NodeData $value): bool
    {
        return match (true) {
            $allowed instanceof Node => ($value instanceof NodeId || $value instanceof NodeData) && $value->id === $allowed->id,
            !$value instanceof Literal => false,
            // 1 and 1.0 are the same number on the wire.
            \is_int($allowed), \is_float($allowed) => (\is_int($value->value) || \is_float($value->value)) && (float) $allowed === (float) $value->value,
            default => $allowed === $value->value,
        };
    }

    private static function show(string|int|float|bool|\DateTimeInterface|TypedLiteral $value): string
    {
        return match (true) {
            $value instanceof TypedLiteral => \sprintf('"%s" of <%s>', $value->value, $value->datatype),
            \is_string($value) => '"' . $value . '"',
            $value instanceof \DateTimeInterface => 'a date',
            \is_float($value) && is_finite($value) => JsonWriter::write($value),
            default => var_export($value, true),
        };
    }
}
