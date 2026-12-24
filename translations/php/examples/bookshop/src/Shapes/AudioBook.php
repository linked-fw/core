<?php

declare(strict_types=1);

namespace Bookshop\Shapes;

use Bookshop\Shop;
use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;

/** It has all that a book has. */
#[LinkedShape(targetClass: Shop::AudioBook, description: 'A book to listen to')]
final class AudioBook extends Book
{
    #[LiteralProperty(path: Shop::minutes, minInclusive: 1)]
    public int $minutes;

    /**
     * In the order in which they are played.
     *
     * @var list<string>
     */
    #[LiteralProperty(path: Shop::tracks, list: true)]
    public array $tracks;
}
