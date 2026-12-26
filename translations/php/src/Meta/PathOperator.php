<?php

declare(strict_types=1);

namespace Linked\Meta;

/** The forms of a property path, by their key in the metadata. */
enum PathOperator: string
{
    case Iri = 'id';
    /** A name kept as it was written; it has no key of its own. */
    case Name = 'name';
    case Sequence = 'seq';
    case Alternative = 'alt';
    case Inverse = 'inv';
    case ZeroOrMore = 'zeroOrMore';
    case OneOrMore = 'oneOrMore';
    case ZeroOrOne = 'zeroOrOne';
    case Negated = 'negatedPropertySet';

    public function takesList(): bool
    {
        return \in_array($this, [self::Sequence, self::Alternative, self::Negated], true);
    }
}
