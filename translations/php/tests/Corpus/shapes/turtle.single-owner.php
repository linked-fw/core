<?php

declare(strict_types=1);

use Linked\Shacl\ShapeTurtle;
use Linked\Tests\Fixtures\FieldNotes\Article;
use Linked\Tests\Fixtures\FieldNotes\Section;
use Linked\Tests\Fixtures\FieldNotes\Topic;
use Linked\Tests\Fixtures\FieldNotes\Trail;
use Linked\Tests\Fixtures\Inventory\Crate;

return [
    'one' => fn() => ShapeTurtle::ofSingleOwners([Section::class], ['field' => 'https://example.org/field/']),
    'lists' => fn() => ShapeTurtle::ofSingleOwners([Article::class], ['field' => 'https://example.org/field/']),
    'several' => fn() => ShapeTurtle::ofSingleOwners([Article::class, Topic::class, Section::class]),
    'nothing-owned' => fn() => ShapeTurtle::ofSingleOwners([Topic::class]),
    'no-target-class' => fn() => ShapeTurtle::ofSingleOwners([Crate::class]),
    'complex-path' => fn() => ShapeTurtle::ofSingleOwners([Trail::class]),
];
