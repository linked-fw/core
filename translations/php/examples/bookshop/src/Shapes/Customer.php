<?php

declare(strict_types=1);

namespace Bookshop\Shapes;

use Bookshop\Shop;
use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Attribute\ObjectProperty;
use Linked\Shape;

#[LinkedShape(targetClass: Shop::Customer)]
final class Customer extends Shape
{
    #[LiteralProperty(path: Shop::name, maxLength: 80)]
    public string $name;

    #[LiteralProperty(path: Shop::email, pattern: '^[^@\s]+@[^@\s]+$')]
    public string $email;

    /**
     * They are kept in the other store, so a query on customers gets no further than their IRIs.
     *
     * @var list<Book>
     */
    #[ObjectProperty(path: Shop::wishes, shape: Book::class)]
    public array $wishes;
}
