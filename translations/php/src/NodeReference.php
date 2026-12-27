<?php

declare(strict_types=1);

namespace Linked;

/** What stands for one node by its IRI: a {@see Node}, a term of an ontology, a row of an answer. */
interface NodeReference
{
    public function iri(): string;
}
