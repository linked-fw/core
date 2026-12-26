<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\People\Person;

return [
    'filtered-size' => fn() => Person::select(fn($p) => $p->name)->where(
        fn($p) => Article::match(fn($a) => $a->author->equals($p))->size()->gt(1),
    ),
];
