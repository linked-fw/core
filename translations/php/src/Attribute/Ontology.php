<?php

declare(strict_types=1);

namespace Linked\Attribute;

use Linked\Package;

/** What a package says of an ontology when it registers it; see {@see Package::registerOntologies()}. */
#[\Attribute(\Attribute::TARGET_CLASS)]
final readonly class Ontology
{
    /**
     * @param string|null       $name            the name within the package; without one, that of the enum in lower case
     * @param string|null       $suggestedPrefix the prefix the ontology suggests; an application decides itself what it loads
     * @param list<string>|null $data            the Turtle files of the ontology, relative to the file of the enum
     */
    public function __construct(
        public ?string $name = null,
        public ?string $suggestedPrefix = null,
        public ?array $data = null,
    ) {}
}
