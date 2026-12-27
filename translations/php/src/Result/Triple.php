<?php

declare(strict_types=1);

namespace Linked\Result;

use Linked\Exception\ResultException;
use Linked\Node;

final readonly class Triple
{
    public function __construct(
        public Node $subject,
        public Node $predicate,
        public Node|Literal $object,
        /** The graph it was read in; null for the default graph. */
        public ?Node $graph = null,
    ) {}

    /** @internal */
    public static function of(mixed $answer): self
    {
        $given = \is_array($answer) ? $answer : throw new ResultException(\sprintf('A read of triples is answered with triples. One of them is %s.', get_debug_type($answer)));

        return new self(
            Values::node($given['subject'] ?? null, 'subject'),
            Values::node($given['predicate'] ?? null, 'predicate'),
            self::object($given['object'] ?? null),
            isset($given['graph']) ? Values::node($given['graph'], 'graph') : null,
        );
    }

    private static function object(mixed $object): Node|Literal
    {
        if (!\is_array($object) || !\array_key_exists('value', $object)) {
            return Values::node($object, 'object');
        }
        ['value' => $value, 'datatype' => $datatype, 'language' => $language] = $object + ['datatype' => null, 'language' => null];
        $datatype = \is_array($datatype) ? $datatype['id'] ?? null : $datatype;
        if (!\is_string($value) || !\is_string($datatype) || $language !== null && !\is_string($language)) {
            throw new ResultException('A literal in a triple has a text, a datatype and perhaps a language. The dataset answered something else.', 'object');
        }

        return new Literal($value, $datatype, $language);
    }
}
