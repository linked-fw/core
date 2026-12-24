<?php

declare(strict_types=1);

namespace Linked\Meta;

/** What the values of a property are (`sh:nodeKind`). */
enum NodeKind: string
{
    case Iri = 'http://www.w3.org/ns/shacl#IRI';
    case BlankNode = 'http://www.w3.org/ns/shacl#BlankNode';
    case Literal = 'http://www.w3.org/ns/shacl#Literal';
    case BlankNodeOrIri = 'http://www.w3.org/ns/shacl#BlankNodeOrIRI';
    case IriOrLiteral = 'http://www.w3.org/ns/shacl#IRIOrLiteral';
    case BlankNodeOrLiteral = 'http://www.w3.org/ns/shacl#BlankNodeOrLiteral';

    /** Whether every value is a node, never a literal. */
    public function isNode(): bool
    {
        return !\in_array(self::Literal, $this->atoms(), true);
    }

    /** @return non-empty-list<self> the single kinds this one admits */
    public function atoms(): array
    {
        return match ($this) {
            self::Iri, self::BlankNode, self::Literal => [$this],
            self::BlankNodeOrIri => [self::BlankNode, self::Iri],
            self::IriOrLiteral => [self::Iri, self::Literal],
            self::BlankNodeOrLiteral => [self::BlankNode, self::Literal],
        };
    }

    /**
     * The kind that admits all the given ones. Three at once have no name in SHACL: the first is taken.
     *
     * @param non-empty-list<self> $kinds
     */
    public static function anyOf(array $kinds): self
    {
        if (\count($kinds) === 2) {
            foreach ([self::BlankNodeOrIri, self::IriOrLiteral, self::BlankNodeOrLiteral] as $pair) {
                if (\in_array($kinds[0], $pair->atoms(), true) && \in_array($kinds[1], $pair->atoms(), true) && $kinds[0] !== $kinds[1]) {
                    return $pair;
                }
            }
        }

        return $kinds[0];
    }
}
