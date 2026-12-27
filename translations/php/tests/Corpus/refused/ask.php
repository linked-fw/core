<?php

declare(strict_types=1);

use Linked\Query\AskQuery;

use function Linked\Tests\Corpus\entity;

return [
    'no-graphs' => fn() => AskQuery::forNode(entity('p1'))->from(),
];
