<?php

declare(strict_types=1);

namespace Bookshop\Shapes;

use Bookshop\Shop;
use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Attribute\ObjectProperty;
use Linked\Node;
use Linked\Ontology\Xsd;
use Linked\Shape;

#[LinkedShape(targetClass: Shop::Book, description: 'A book the shop sells')]
final class Book extends Shape
{
    /** The type says that there is one, and that it is required. */
    #[LiteralProperty(path: Shop::title, minLength: 1, maxLength: 120)]
    public string $title;

    #[LiteralProperty(path: Shop::isbn, pattern: '^97[89][0-9]{10}$')]
    public string $isbn;

    #[LiteralProperty(path: Shop::price, datatype: Xsd::decimal, minExclusive: 0, maxInclusive: 500)]
    public ?float $price;

    #[LiteralProperty(path: Shop::published, datatype: Xsd::date)]
    public ?\DateTimeImmutable $published;

    #[ObjectProperty(path: Shop::author)]
    public Author $author;

    #[ObjectProperty(path: Shop::genre, class: Shop::Genre, in: [Shop::Fiction, Shop::Poetry, Shop::Travel])]
    public ?Node $genre;

    /**
     * They belong to the book, and go when it goes.
     *
     * @var list<Chapter>
     */
    #[ObjectProperty(path: Shop::chapters, shape: Chapter::class, contains: true, maxCount: 100)]
    public array $chapters;
}
