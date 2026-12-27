<?php

declare(strict_types=1);

namespace Linked\Extension;

use Linked\NodeReference;

/** How a store calls a function of an extension. A query has only its name. */
final readonly class ExtensionFunction
{
    public string $iri;

    /** @var list<string> */
    public array $trailing;

    /**
     * @param string|NodeReference       $iri      of the function
     * @param list<string|NodeReference> $trailing IRIs that come after the arguments of the query, like that of a unit
     */
    public function __construct(string|NodeReference $iri, array $trailing = [])
    {
        $this->iri = $iri instanceof NodeReference ? $iri->iri() : $iri;
        $this->trailing = array_map(static fn(string|NodeReference $one) => $one instanceof NodeReference ? $one->iri() : $one, $trailing);
    }
}
