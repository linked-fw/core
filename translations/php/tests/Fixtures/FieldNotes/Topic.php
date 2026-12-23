<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures\FieldNotes;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Datatype;
use Linked\Node;
use Linked\Shape;

#[LinkedShape(targetClass: 'field:Topic', description: 'A subject a note is about.')]
final class Topic extends Shape
{
    #[Property(path: new Node(Field::NS . 'topicName'), datatype: Datatype::Any)]
    public ?string $name;

    /** @var list<Topic> */
    #[Property(path: new Node(Field::NS . 'broader'), shape: Topic::class)]
    public array $broader;
}
