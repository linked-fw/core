<?php

declare(strict_types=1);

use Linked\Ontology\OntologyGraphs;
use Linked\Shacl\ShapeGraphs;

require __DIR__ . '/bootstrap.php';

// Run it at every deployment: it writes what changed to each store that needs it.
$syncs = [
    'ontologies' => OntologyGraphs::syncRouted(),
    'shapes' => ShapeGraphs::syncRouted(appGraph: 'https://bookshop.example/graph/shapes', appPackage: 'bookshop'),
];

foreach ($syncs as $what => $sync) {
    foreach ($sync->targets as ['dataset' => $store, 'result' => $result]) {
        echo "$store: $what of ", implode(', ', $result->written) ?: 'nothing', "\n";
    }
    foreach ($sync->failed as ['dataset' => $store, 'error' => $error]) {
        fwrite(STDERR, "$store: {$error->getMessage()}\n");
        $status = 1;
    }
}
exit($status ?? 0);
