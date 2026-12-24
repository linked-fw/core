<?php

declare(strict_types=1);

namespace Linked\Shacl;

/** What {@see ShapeGraphs::sync()} did in one dataset. */
final readonly class ShapeGraphsResult implements \JsonSerializable
{
    /** @internal */
    public function __construct(
        /** Where the shapes went: `package`, `default`, or the IRI of the graph that has them all. */
        public string $target,
        /** @var list<string> the packages whose shapes were written, sorted */
        public array $written = [],
        /** @var list<string> those whose shapes had not changed, sorted */
        public array $skipped = [],
        /** @var list<string> the packages that are gone, whose shapes were taken out of the store */
        public array $pruned = [],
        /** How many shapes were removed from the default graph, where an earlier sync had left them. */
        public int $cleaned = 0,
        /** What became of the graph of the application: 'written', 'skipped' or 'dropped'; null when none was named. */
        public ?string $appGraph = null,
        /** How many shapes were written to the default graph, when they went there; else null. */
        public ?int $defaultGraph = null,
        /** Whether they went to the default graph because the dataset takes no queries on whole graphs. */
        public bool $isFallback = false,
    ) {}

    /** @return array<string, mixed> as core writes it */
    public function jsonSerialize(): array
    {
        return [
            'written' => $this->written,
            'skipped' => $this->skipped,
            'pruned' => $this->pruned,
            'cleaned' => $this->cleaned,
            ...array_filter(['appGraph' => $this->appGraph, 'defaultGraph' => $this->defaultGraph], static fn(mixed $value) => $value !== null),
            'target' => $this->target,
            ...$this->isFallback ? ['fallback' => true] : [],
        ];
    }
}
