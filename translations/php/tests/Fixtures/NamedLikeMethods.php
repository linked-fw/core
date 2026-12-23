<?php

declare(strict_types=1);

namespace Linked\Tests\Fixtures;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;
use Linked\Shape;

/** Has properties with the names of methods and of what the library keeps in its own objects. */
#[LinkedShape(package: 'acme/declared')]
final class NamedLikeMethods extends Shape
{
    #[Property(path: 'https://acme.example/count')]
    public int $count;

    #[Property(path: 'https://acme.example/where')]
    public string $where;

    #[Property(path: 'https://acme.example/equals')]
    public string $equals;

    #[Property(path: 'https://acme.example/path')]
    public string $path;

    #[Property(path: 'https://acme.example/shape')]
    public string $shape;

    #[Property(path: 'https://acme.example/context')]
    public string $context;

    #[Property(path: 'https://acme.example/value')]
    public string $value;

    /** @var list<self> */
    #[Property(path: 'https://acme.example/select', shape: self::class)]
    public array $select;
}
