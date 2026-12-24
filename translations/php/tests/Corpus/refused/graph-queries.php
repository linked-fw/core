<?php

declare(strict_types=1);

use Linked\Graph\DraftGraph;
use Linked\Graph\NamedGraph;
use Linked\Ontology\Graphs;

return [
    'relative' => fn() => DraftGraph::delete('d'),
    'portable' => fn() => DraftGraph::delete(Graphs::default),
    'registry' => fn() => NamedGraph::update([])->for(Graphs::registry),
    'upsert' => fn() => DraftGraph::upsert([]),
    'delete-all' => fn() => DraftGraph::deleteAll(),
    'delete-where' => fn() => DraftGraph::deleteWhere(fn($g) => $g->name->isDefined()),
];
