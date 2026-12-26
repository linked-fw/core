<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\People;

use Linked\Query\Component;
use Linked\Query\FieldSet;

/** Shows a person, and says what it needs for that. */
final class PersonCard implements Component
{
    public static function query(): FieldSet
    {
        return FieldSet::for(Person::class, fn($p) => ['name' => $p->name, 'hobby' => $p->hobby]);
    }
}
