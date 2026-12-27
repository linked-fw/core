<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Shape;

/** Does not say of what datatype its values are. */
#[LinkedShape(targetClass: 'https://example.org/Untold', package: '@acme/declared')]
final class Untold extends Shape
{
    /** @var list<mixed> */
    #[LiteralProperty(path: 'https://example.org/tag')]
    public array $tags;

    #[LiteralProperty(path: 'https://example.org/note', maxCount: 1)]
    public mixed $note;
}
