<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Datatype;
use Linked\Node;
use Linked\Shape;

#[LinkedShape(targetClass: 'field:Entry', description: 'Anything with a code.', sharedTargetClass: true)]
class Entry extends Shape
{
    #[Property(
        path: 'field:code',
        name: 'Code',
        description: 'The code printed on the label.',
        pattern: '^[a-z]{2}-\d+$',
        patternFlags: 'i',
        minLength: 4,
        maxLength: 12,
        order: 1,
        group: 'field:IdentityGroup',
        displayRank: 1,
        datatype: Datatype::String
    )]
    public string $code;

    #[Property(path: new Node(Field::NS . 'createdAt'), displayHidden: true)]
    public ?\DateTimeImmutable $createdAt;

    /** @var list<string> */
    #[Property(path: new Node(Field::NS . 'remark'), datatype: Datatype::Any, deactivated: true)]
    public array $remarks;

    #[Property(path: new Node(Field::NS . 'legacyId'), datatype: Datatype::Any)]
    public ?string $legacyId;
}
