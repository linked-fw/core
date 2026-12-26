<?php

declare(strict_types=1);

namespace Bookshop\Shapes;

use Bookshop\PageRange;
use Bookshop\Shop;
use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Attribute\ObjectProperty;
use Linked\Shape;
use Linked\TypedLiteral;

#[LinkedShape(targetClass: Shop::Review, description: 'What a reader thinks of a book')]
final class Review extends Shape
{
    #[ObjectProperty(path: Shop::book)]
    public Book $book;

    #[LiteralProperty(path: Shop::stars, minInclusive: 1, maxInclusive: 5)]
    public int $stars;

    /** A literal that PHP has no value for: the shape names its datatype. */
    #[LiteralProperty(path: Shop::edition, datatype: Shop::EditionCode)]
    public ?TypedLiteral $edition;

    /** The pages it is about. The class says which datatype that is. */
    #[LiteralProperty(path: Shop::about)]
    public ?PageRange $about;

    /**
     * An array does not say of what it is, so the datatype has to be named.
     *
     * @var list<PageRange>
     */
    #[LiteralProperty(path: Shop::skipped, datatype: Shop::PageRange)]
    public array $skipped;

    #[LiteralProperty(path: Shop::recommended)]
    public ?bool $recommended;
}
