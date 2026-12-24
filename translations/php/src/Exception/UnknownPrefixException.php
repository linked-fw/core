<?php

declare(strict_types=1);

namespace Linked\Exception;

/** A prefixed name has a prefix that was not loaded. */
final class UnknownPrefixException extends QueryException
{
    public function __construct(
        public readonly string $prefix,
        public readonly string $value,
    ) {
        parent::__construct($prefix === $value ? \sprintf('"%s" is no IRI and no prefixed name (`ex:%1$s`).', $value) : \sprintf(
            'Unknown prefix "%s" in "%s". Add it with Prefix::add(\'%1$s\', \'https://…\'), or write the full IRI.',
            $prefix,
            $value,
        ));
    }
}
