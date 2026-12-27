<?php

declare(strict_types=1);

namespace Linked\Ontology;

/** What {@see OntologyGraphs::sync()} did in one dataset. */
final readonly class OntologyGraphsResult implements \JsonSerializable
{
    /** @internal */
    public function __construct(
        /** Where the ontologies went: `package`, or the IRI of the graph that has them all. */
        public string $target,
        /** @var list<string> the packages whose ontologies were written, sorted */
        public array $written = [],
        /** @var list<string> those whose ontologies had not changed or could not be read, sorted */
        public array $skipped = [],
        /** @var list<string> the packages that are gone, whose ontologies were taken out of the store */
        public array $pruned = [],
    ) {}

    /** @return array<string, mixed> as core writes it */
    public function jsonSerialize(): array
    {
        return ['written' => $this->written, 'skipped' => $this->skipped, 'pruned' => $this->pruned, 'target' => $this->target];
    }
}
