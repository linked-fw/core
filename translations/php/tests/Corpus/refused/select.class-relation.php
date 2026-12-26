<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\FieldNotes\Article;

return [
    'own-property' => fn() => Article::select(fn($a) => $a->topics->name),
];
