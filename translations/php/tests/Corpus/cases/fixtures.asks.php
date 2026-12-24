<?php

declare(strict_types=1);

use Linked\Dataset;

use function Linked\Tests\Corpus\entity;

use Linked\Tests\Fixtures\People\Person;
use Linked\Transaction;

return [
    'exists-by-id' => fn() => fn(Dataset|Transaction|null $dataset) => Person::exists(entity('p1'), $dataset),
    'exists-where' => fn() => Person::select()->where(fn($p) => $p->name->equals('Semmy'))->toAsk(),
    'exists-normalised' => fn() => Person::select(fn($p) => [$p->name, $p->friends->name])
        ->orderBy(fn($p) => $p->name)
        ->for(entity('p1'))
        ->toAsk(),
    'exists-paginated' => fn() => Person::select(fn($p) => $p->friends->name)
        ->for(entity('p1'))
        ->offset(10)
        ->limit(50)
        ->exists(...),
];
