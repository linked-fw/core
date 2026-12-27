<?php

declare(strict_types=1);

namespace Linked\Exception;

/** A query names a context that has no value, where the node itself is needed. It was not sent. */
final class UnresolvedContextException extends QueryException
{
    public function __construct(public readonly string $contextName, string $needs = 'The query')
    {
        parent::__construct(\sprintf(
            '%s needs the node itself, and the context "%s" has no value. Nothing was sent. Set it first: QueryContext::set(\'%2$s\', …).',
            $needs,
            $contextName,
        ));
    }
}
