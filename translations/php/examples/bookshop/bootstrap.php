<?php

declare(strict_types=1);

use Bookshop\PageRange;
use Bookshop\PageRangeExpression;
use Bookshop\Shapes\Customer;
use Bookshop\Shop;
use Linked\DatasetsConfig;
use Linked\Extension\ExtensionDatatype;
use Linked\Extension\QueryExtension;
use Linked\Extension\QueryExtensions;
use Linked\LinkedStorage;
use Linked\Package;
use Linked\Shapes;

require __DIR__ . '/../../vendor/autoload.php';

// What the shop adds to the query language: a value type, and functions that its store has.
QueryExtensions::register(new QueryExtension(
    'pages',
    functions: ['overlaps' => Shop::pagesOverlap, 'length' => Shop::pagesLength],
    datatypes: [new ExtensionDatatype(Shop::PageRange, PageRange::class, PageRangeExpression::class)],
));

// What there is: the package with its ontology, and every shape in the folder.
Package::register('bookshop', namespace: 'Bookshop')->registerOntologies([Shop::class]);
Shapes::discover(__DIR__ . '/src/Shapes', namespace: 'Bookshop\Shapes');

// Where it is kept: books and authors in one store, customers in another.
$stores = DatasetsConfig::fromFile(__DIR__ . '/datasets.json')->loadStores();
LinkedStorage::setDefaultDataset($stores['books']);
LinkedStorage::setDatasetForShapes($stores['customers'], [Customer::class]);
