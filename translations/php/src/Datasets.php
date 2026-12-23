<?php

declare(strict_types=1);

namespace Linked;

use Linked\Exception\QueryException;

/** The dataset that queries go to when they are not given one. */
final class Datasets
{
    private static ?Dataset $default = null;

    public static function setDefault(?Dataset $dataset): void
    {
        self::$default = $dataset;
    }

    public static function default(): Dataset
    {
        return self::$default ?? throw new QueryException('No dataset to send this to. Set one at start-up, Datasets::setDefault($dataset), or give it to the call.');
    }
}
