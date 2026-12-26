<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\Refused;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Ontology\Xsd;
use Linked\Shape;

/** Gives a list the datatype of its members. */
#[LinkedShape(package: '@example/Field_Notes')]
final class ListWithDatatype extends Shape
{
    /** @var list<string> */
    #[LiteralProperty(path: 'field:x2', list: true, datatype: Xsd::string)]
    public array $items;
}
