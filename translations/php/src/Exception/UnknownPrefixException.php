<?php

declare(strict_types=1);

namespace Linked\Exception;

/** A prefixed name has a prefix that was not loaded. */
final class UnknownPrefixException extends QueryException
{
    public function __construct(
        public readonly string $prefix,
        public readonly string $value,
        ?string $suggested = null,
    ) {
        parent::__construct($prefix === $value ? \sprintf('"%s" is no IRI and no prefixed name (`ex:%1$s`).', $value) : \sprintf(
            'Unknown prefix "%s" in "%s". %s Prefix::add(\'%1$s\', \'%s\'), or write the full IRI.',
            $prefix,
            $value,
            $suggested === null ? 'Add it with' : 'An ontology suggests it, which does not load it. Do that with',
            $suggested ?? 'https://…',
        ));
    }
}
