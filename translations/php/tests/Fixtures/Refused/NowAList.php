<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\ListOf;
use Linked\Tests\Fixtures\People\Person;

/** Turns many values into one ordered list. */
#[LinkedShape(package: '@example/Field_Notes')]
final class NowAList extends Person
{
    /** @var list<string> */
    #[Property(list: ListOf::Literals)]
    public array $nickNames;
}
