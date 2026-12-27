<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Ontology\Xsd;
use Linked\Shape;

#[LinkedShape(targetClass: 'field:Entry', description: 'Anything with a code.', sharedTargetClass: true)]
class Entry extends Shape
{
    #[LiteralProperty(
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
        datatype: Xsd::string
    )]
    public string $code;

    #[LiteralProperty(path: Field::createdAt, displayHidden: true)]
    public ?\DateTimeImmutable $createdAt;

    /** @var list<string> */
    #[LiteralProperty(path: Field::remark, deactivated: true)]
    public array $remarks;

    #[LiteralProperty(path: Field::legacyId, maxCount: 1)]
    public mixed $legacyId;
}
