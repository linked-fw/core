<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Attribute\ObjectProperty;
use Linked\Shape;

#[LinkedShape(targetClass: 'field:Topic', description: 'A subject a note is about.')]
class Topic extends Shape
{
    #[LiteralProperty(path: Field::topicName)]
    public ?string $name;

    /** @var list<Topic> */
    #[ObjectProperty(path: Field::broader, shape: Topic::class)]
    public array $broader;
}
