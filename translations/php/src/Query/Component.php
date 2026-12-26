<?php

declare(strict_types=1);

namespace Linked\Query;

use Linked\Shape;

/** Something that shows a node, and says what it needs of it. */
interface Component
{
    /** @return Select<covariant Shape>|FieldSet<covariant Shape> */
    public static function query(): Select|FieldSet;
}
