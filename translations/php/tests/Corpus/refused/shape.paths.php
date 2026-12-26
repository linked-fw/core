<?php

declare(strict_types=1);

use Linked\Shapes;
use Linked\Tests\Fixtures\Refused;

return [
    'empty-step' => fn() => Shapes::of(Refused\EmptyStep::class),
    'no-iri' => fn() => Shapes::of(Refused\RelativePath::class),
    'unclosed' => fn() => Shapes::of(Refused\UnclosedPath::class),
];
