<?php

declare(strict_types=1);

use Bookshop\Shapes\Book;
use Bookshop\Shapes\Chapter;
use Bookshop\Shapes\Customer;
use Bookshop\Shop;
use Linked\Exception\RemoteDatasetUnreachableException;
use Linked\Exception\ValidationException;
use Linked\Node;

require __DIR__ . '/bootstrap.php';

set_exception_handler(static function (Throwable $error): never {
    fwrite(STDERR, $error->getMessage() . "\n");
    if ($error instanceof RemoteDatasetUnreachableException) {
        fwrite(STDERR, "Start the servers of the example first, in another terminal: php examples/bookshop/server.php\n");
    }
    exit(1);
});

// A write: an author of its own, and two chapters.
$book = Book::create([
    'title' => 'North by Ferry',
    'isbn' => '9780306406157',
    'price' => 14.5,
    'published' => new DateTimeImmutable('2024-03-01'),
    'genre' => Shop::Travel,
    'author' => ['name' => 'Moa Berg', 'website' => new Node('https://moa.example/')],
    'chapters' => [
        Chapter::node(['title' => 'Harbour', 'pages' => 12]),
        Chapter::node(['title' => 'Open sea', 'pages' => 30]),
    ],
])->exec();
echo 'Added ', $book->id, "\n";

// A read. Each row has the fields that were selected, with their types.
$rows = Book::select(fn($b) => [
    $b->title,
    $b->price,
    $b->published,
    $b->author->name,
    $b->chapters->select(fn($c) => $c->title),
])
    ->where(fn($b) => $b->genre->equals(Shop::Travel)->and($b->price->lte(20)))
    ->orderBy(fn($b) => $b->title)
    ->limit(10)
    ->exec();

foreach ($rows as $row) {
    printf("%s by %s, %s, %.2f, %d chapters\n", $row->title, $row->author?->name, $row->published?->format('Y'), $row->price, \count($row->chapters));
}

// Changes: a value computed from the old one, and one node added to a set.
Book::update(fn($b) => ['price' => $b->price->times(0.9)])->where(fn($b) => $b->published->lt(new DateTimeImmutable('2020-01-01')))->exec();
Customer::update(['wishes' => ['add' => new Node($book->id)]])->for('https://bookshop.example/customer/7')->exec();

// Customers are in a store of their own; which one is not said here.
$fans = Customer::select(fn($c) => $c->name)->where(fn($c) => $c->wishes->some(fn($w) => $w->equals(new Node($book->id))))->exec();
echo \count($fans), ' on the list: ', implode(', ', array_map(fn($fan) => $fan->name, $fans)), "\n";

// What the shape does not allow is refused before anything is sent.
try {
    Book::create(['title' => 'Untitled', 'isbn' => '12-34', 'price' => -1.0, 'author' => ['name' => 'Nobody'], 'genre' => Shop::Book])->exec();
} catch (ValidationException $error) {
    echo $error->getMessage(), "\n";
}
