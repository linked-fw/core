<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\DisallowProperty;
use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Ontology\Xsd;

#[LinkedShape(targetClass: 'field:PressRelease', name: 'PressRelease')]
final class PressReleaseShape extends Article
{
    #[LiteralProperty(maxLength: 80, datatype: Xsd::string)]
    public string $title;

    /** @var non-empty-list<string> */
    #[LiteralProperty(path: Field::contact, datatype: Xsd::string, minCount: 1, maxCount: 3)]
    public array $contacts;

    #[DisallowProperty]
    public ?string $legacyId;
}
