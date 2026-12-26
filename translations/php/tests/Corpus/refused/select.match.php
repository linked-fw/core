<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\FieldNotes\Article;

return [
    'outside' => fn() => Article::match(fn($a) => $a->title->equals('Dikes')),
];
