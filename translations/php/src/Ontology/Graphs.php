<?php

declare(strict_types=1);

namespace Linked\Ontology;

/** The graphs that every store has, under names that do not depend on the store. */
enum Graphs: string implements Term
{
    use Terms;

    public const NS = 'https://linked.cm/pkg/core/graph/';

    /** The default graph. */
    case default = self::NS . 'default';
    /** Every named graph together. */
    case union = self::NS . 'union';
    /** The graphs of all ontologies; the store knows which. */
    case allOntologies = self::NS . 'all-ontologies';
    /** The graphs of all shapes; the store knows which. */
    case allShapes = self::NS . 'all-shapes';
    /** The records of the named graphs themselves. */
    case registry = self::NS . 'registry';
}
