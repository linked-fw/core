<?php

declare(strict_types=1);

use Bookshop\Shapes\Customer;
use Bookshop\Shop;
use Linked\DatasetsConfig;
use Linked\LinkedStorage;
use Linked\Package;
use Linked\Shapes;

require __DIR__ . '/../../vendor/autoload.php';

// What there is: the package with its ontology, and every shape in the folder.
Package::register('bookshop', namespace: 'Bookshop')->registerOntologies([Shop::class]);
Shapes::discover(__DIR__ . '/src/Shapes', namespace: 'Bookshop\Shapes');

// Where it is kept: books and authors in one store, customers in another.
$stores = DatasetsConfig::fromFile(__DIR__ . '/datasets.json')->loadStores();
LinkedStorage::setDefaultDataset($stores['books']);
LinkedStorage::setDatasetForShapes($stores['customers'], [Customer::class]);
