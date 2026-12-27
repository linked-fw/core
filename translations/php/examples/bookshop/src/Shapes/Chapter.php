<?php

declare(strict_types=1);

namespace Bookshop\Shapes;

use Bookshop\Shop;
use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Shape;

#[LinkedShape(targetClass: Shop::Chapter)]
final class Chapter extends Shape
{
    #[LiteralProperty(path: Shop::title, maxLength: 120)]
    public string $title;

    #[LiteralProperty(path: Shop::pages, minInclusive: 1)]
    public ?int $pages;
}
