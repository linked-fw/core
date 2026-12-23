<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Datatype;
use Linked\ListOf;
use Linked\Node;
use Linked\Shape;

#[LinkedShape(targetClass: 'field:Unsealed')]
class Unsealed extends Shape
{
    /** @var list<string> */
    #[Property(path: new Node(Field::NS . 'stated'), datatype: Datatype::Any, maxCount: 3)]
    public array $stated;

    /** @var list<string> */
    #[Property(path: new Node(Field::NS . 'unlimited'), datatype: Datatype::Any)]
    public array $unlimited;

    /** @var list<string> */
    #[Property(path: new Node(Field::NS . 'listed'), list: ListOf::Literals)]
    public array $listed;

    /** @var list<string> */
    #[Property(path: new Node(Field::NS . 'narrowed'), datatype: Datatype::Any, maxCount: 2)]
    public array $narrowed;
}
