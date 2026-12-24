<?php

declare(strict_types=1);

use Linked\Shacl\ShapeGraphs;

require __DIR__ . '/bootstrap.php';

// Run it at every deployment: it writes the shapes that changed to each store that has nodes of them.
$sync = ShapeGraphs::syncRouted(appGraph: 'https://bookshop.example/graph/shapes', appPackage: 'bookshop');

foreach ($sync->targets as ['dataset' => $store, 'result' => $result]) {
    echo $store, ': wrote ', implode(', ', $result->written) ?: 'nothing', "\n";
}
foreach ($sync->failed as ['dataset' => $store, 'error' => $error]) {
    fwrite(STDERR, "$store: {$error->getMessage()}\n");
}
exit($sync->failed === [] ? 0 : 1);
