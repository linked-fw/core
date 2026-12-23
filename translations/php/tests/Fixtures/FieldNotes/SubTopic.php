<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Datatype;
use Linked\Node;

/** Without a class of its own: it has that of its parent. */
#[LinkedShape]
final class SubTopic extends Topic
{
    #[Property(path: new Node(Field::NS . 'scope'), datatype: Datatype::Any)]
    public ?string $scope;
}
