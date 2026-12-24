<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;

/** Without a class of its own: it has that of its parent. */
#[LinkedShape]
final class SubTopic extends Topic
{
    #[LiteralProperty(path: Field::scope)]
    public ?string $scope;
}
