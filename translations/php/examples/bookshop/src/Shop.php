<?php

declare(strict_types=1);

namespace Bookshop;

use Linked\Attribute\Ontology;
use Linked\Ontology\Term;
use Linked\Ontology\Terms;

/** The vocabulary of the bookshop: one case for each term. */
#[Ontology(suggestedPrefix: 'shop', data: ['../data/shop.ttl'])]
enum Shop: string implements Term
{
    use Terms;

    public const NS = 'https://bookshop.example/ont/';

    // Classes
    case AudioBook = self::NS . 'AudioBook';
    case Author = self::NS . 'Author';
    case Book = self::NS . 'Book';
    case Chapter = self::NS . 'Chapter';
    case Customer = self::NS . 'Customer';
    case Genre = self::NS . 'Genre';
    case Review = self::NS . 'Review';

    // Datatypes, and the functions on them
    case EditionCode = self::NS . 'EditionCode';
    case PageRange = self::NS . 'PageRange';
    case pagesLength = self::NS . 'pagesLength';
    case pagesOverlap = self::NS . 'pagesOverlap';

    // Properties
    case about = self::NS . 'about';
    case author = self::NS . 'author';
    case book = self::NS . 'book';
    case chapters = self::NS . 'chapters';
    case edition = self::NS . 'edition';
    case email = self::NS . 'email';
    case genre = self::NS . 'genre';
    case isbn = self::NS . 'isbn';
    case minutes = self::NS . 'minutes';
    case name = self::NS . 'name';
    case pages = self::NS . 'pages';
    case price = self::NS . 'price';
    case published = self::NS . 'published';
    case recommended = self::NS . 'recommended';
    case skipped = self::NS . 'skipped';
    case stars = self::NS . 'stars';
    case title = self::NS . 'title';
    case tracks = self::NS . 'tracks';
    case website = self::NS . 'website';
    case wishes = self::NS . 'wishes';

    // Genres
    case Fiction = self::NS . 'Fiction';
    case Poetry = self::NS . 'Poetry';
    case Travel = self::NS . 'Travel';
}
