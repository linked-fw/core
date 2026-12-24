<?php

declare(strict_types=1);

namespace Linked\Model;

use Linked\Exception\QueryException;

/** A node known by its IRI. */
final readonly class NodeId implements Value
{
    public function __construct(public string $id)
    {
        if ($id === '') {
            throw new QueryException('A node cannot have an empty text as its IRI. Is a value missing where this query is written?');
        }
    }
}
