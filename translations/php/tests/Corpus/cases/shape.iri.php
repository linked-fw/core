<?php

declare(strict_types=1);

use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\FieldNotes\PressReleaseShape;
use Linked\Tests\Fixtures\Inventory\Part;

return [
    'package' => fn() => Article::select(),
    'own-root' => fn() => Part::select(),
    'explicit-name' => fn() => PressReleaseShape::select(),
];
