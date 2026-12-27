<?php

declare(strict_types=1);

namespace Linked\Ontology;

use Linked\NodeReference;

/**
 * A term of an ontology. An ontology is an enum with one case for each term, named as the term is:
 *
 *     enum Schema: string implements Term
 *     {
 *         use Terms;
 *
 *         public const NS = 'https://schema.org/';
 *
 *         case Person = self::NS . 'Person';
 *         case name = self::NS . 'name';
 *     }
 *
 * `Schema::name` goes wherever a node goes: in the attributes of a shape, in a query, in data. PHP refuses one
 * name for a case, in any spelling: call the term `class` `class_`. A term whose name is no PHP name gets an
 * underscore for what is not allowed: `_3DModel`, `ISO639_2`.
 */
interface Term extends \BackedEnum, NodeReference {}
