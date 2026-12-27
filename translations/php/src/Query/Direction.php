<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Exception\QueryException;

/** @internal */
final class Direction
{
    /** @return 'ASC'|'DESC' */
    public static function of(string $direction): string
    {
        return match (strtoupper($direction)) {
            'ASC' => 'ASC',
            'DESC' => 'DESC',
            default => throw new QueryException(\sprintf('A direction is ASC or DESC, not "%s".', $direction)),
        };
    }
}
