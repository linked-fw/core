<?php

declare(strict_types=1);

namespace Linked;

use Linked\Exception\QueryException;

/**
 * A literal of a datatype that PHP has no value for: its text, and the IRI of the datatype.
 *
 *     Booking::select(fn($b) => $b->name)->where(fn($b) => $b->code->equals(new TypedLiteral('A-1', Field::code)))
 *
 * Both are kept as they are given: no prefix is expanded, and the text may be empty. An extension of the query language
 * can give a datatype a class of its own below this one; see {@see Extension\ExtensionDatatype}.
 */
class TypedLiteral implements \JsonSerializable, \Stringable
{
    public readonly string $datatype;

    /** @param string|NodeReference $datatype an IRI, or a term of an ontology */
    public function __construct(
        public readonly string $value,
        string|NodeReference $datatype,
    ) {
        $this->datatype = $datatype instanceof NodeReference ? $datatype->iri() : $datatype;
        if ($this->datatype === '') {
            throw new QueryException('A typed literal needs the IRI of its datatype.');
        }
    }

    /** Whether it is the same literal: the same text and datatype. */
    public function isSameAs(self $other): bool
    {
        return [$this->value, $this->datatype] === [$other->value, $other->datatype];
    }

    /** @return array{'@value': string, '@type': string} */
    public function jsonSerialize(): array
    {
        return ['@value' => $this->value, '@type' => $this->datatype];
    }

    public function __toString(): string
    {
        return $this->value;
    }
}
