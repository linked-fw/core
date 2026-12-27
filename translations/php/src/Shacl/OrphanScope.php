<?php

declare(strict_types=1);

namespace Linked\Shacl;

/** What a sync does with the shapes in the store that are not registered in this program. */
enum OrphanScope
{
    /** It leaves them. */
    case None;

    /**
     * It deletes those in the namespaces of the shapes it writes. Only for a program that registers every
     * shape of each of its packages.
     */
    case OwnedNamespaces;

    /** It deletes them all. Only for a program that registers every shape the store should have. */
    case All;
}
