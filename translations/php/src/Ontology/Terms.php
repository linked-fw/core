<?php

declare(strict_types=1);

namespace Linked\Ontology;

use Linked\Node;

/** What the enum of an ontology has besides its terms. It needs a constant `NS`: the namespace IRI. */
trait Terms
{
    /** A term of the namespace by its local name, for one that has no case. */
    public static function ns(string $local): Node
    {
        return new Node(self::NS . $local);
    }

    public function iri(): string
    {
        return $this->value;
    }
}
