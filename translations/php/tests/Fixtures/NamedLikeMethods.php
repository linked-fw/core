<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Attribute\ObjectProperty;
use Linked\Shape;

/** Has properties with the names of methods and of what the library keeps in its own objects. */
#[LinkedShape(package: 'acme/declared')]
final class NamedLikeMethods extends Shape
{
    #[LiteralProperty(path: 'https://acme.example/count')]
    public int $count;

    #[LiteralProperty(path: 'https://acme.example/where')]
    public string $where;

    #[LiteralProperty(path: 'https://acme.example/equals')]
    public string $equals;

    #[LiteralProperty(path: 'https://acme.example/path')]
    public string $path;

    #[LiteralProperty(path: 'https://acme.example/shape')]
    public string $shape;

    #[LiteralProperty(path: 'https://acme.example/context')]
    public string $context;

    #[LiteralProperty(path: 'https://acme.example/value')]
    public string $value;

    /** @var list<self> */
    #[ObjectProperty(path: 'https://acme.example/select', shape: self::class)]
    public array $select;
}
