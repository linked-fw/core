<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\People;

use Linked\Query\Component;
use Linked\Query\Select;

/** Shows a person by name. */
final class PersonNameCard implements Component
{
    /** @return Select<Person> */
    public static function query(): Select
    {
        return Person::select(fn($p) => ['name' => $p->name]);
    }
}
