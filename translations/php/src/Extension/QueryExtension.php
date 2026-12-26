<?php

declare(strict_types=1);

namespace Linked\Extension;

use Linked\Dataset;
use Linked\NodeReference;

/**
 * Functions, aggregates and value types that a package adds to the query language.
 *
 * A call is written with the names, `["geo.distance", …]`, and the query then says that it needs `geo`. It is only sent to a
 * dataset that has the name in {@see Dataset::supports()}.
 */
final readonly class QueryExtension
{
    /** @var array<string, ExtensionFunction> */
    public array $functions;

    /** @var array<string, ExtensionFunction> */
    public array $aggregates;

    /**
     * @param string                                                $name       a lower-case letter, then letters and digits
     * @param array<string, string|NodeReference|ExtensionFunction> $functions  their IRIs, by name
     * @param array<string, string|NodeReference>                   $aggregates the same
     * @param list<ExtensionDatatype>                               $datatypes
     */
    public function __construct(
        public string $name,
        array $functions = [],
        array $aggregates = [],
        public array $datatypes = [],
    ) {
        $read = static fn(string|NodeReference|ExtensionFunction $function) => $function instanceof ExtensionFunction ? $function : new ExtensionFunction($function);
        $this->functions = array_map($read, $functions);
        $this->aggregates = array_map($read, $aggregates);
    }
}
