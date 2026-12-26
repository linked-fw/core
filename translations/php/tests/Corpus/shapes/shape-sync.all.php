<?php

declare(strict_types=1);

use Linked\Dataset;
use Linked\Shacl\ShapeSync;

return [
    'empty-store' => fn(Dataset $store) => ShapeSync::all($store),
    'unchanged' => fn(Dataset $store) => ShapeSync::all($store),
    'one-changed' => fn(Dataset $store) => ShapeSync::all($store),
    'order' => fn(Dataset $store) => ShapeSync::all($store),
    'core-package' => fn(Dataset $store) => ShapeSync::all($store),
    'orphan-left' => fn(Dataset $store) => ShapeSync::all($store),
    'force' => fn(Dataset $store) => ShapeSync::all($store, force: true),
];
