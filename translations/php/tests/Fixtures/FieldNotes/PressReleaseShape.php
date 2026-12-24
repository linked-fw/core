<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\Disallow;
use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Datatype;
use Linked\Node;

#[LinkedShape(targetClass: 'field:PressRelease', name: 'PressRelease')]
final class PressReleaseShape extends Article
{
    #[Property(maxLength: 80, datatype: Datatype::String)]
    public string $title;

    /** @var non-empty-list<string> */
    #[Property(path: new Node(Field::NS . 'contact'), datatype: Datatype::String, minCount: 1, maxCount: 3)]
    public array $contacts;

    #[Disallow]
    public ?string $legacyId;
}
