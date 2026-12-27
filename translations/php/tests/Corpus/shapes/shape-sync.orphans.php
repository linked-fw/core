<?php

declare(strict_types=1);

use Linked\Dataset;
use Linked\Shacl\OrphanScope;
use Linked\Shacl\ShapeSync;

return [
    'all' => fn(Dataset $store) => ShapeSync::all($store, OrphanScope::All),
    'owned' => fn(Dataset $store) => ShapeSync::all($store, OrphanScope::OwnedNamespaces),
    'none' => fn(Dataset $store) => ShapeSync::all($store, OrphanScope::None),
    'after-writes' => fn(Dataset $store) => ShapeSync::all($store, OrphanScope::All),
    'force' => fn(Dataset $store) => ShapeSync::all($store, OrphanScope::All, force: true),
    'owned-built-in-only' => fn(Dataset $store) => ShapeSync::all($store, OrphanScope::OwnedNamespaces),
];
