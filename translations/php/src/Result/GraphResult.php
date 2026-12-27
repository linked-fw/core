<?php

declare(strict_types=1);

namespace Linked\Result;

use Linked\Exception\ResultException;

/** What became of a graph after a query on it as a whole. */
final readonly class GraphResult implements \JsonSerializable
{
    /** @internal */
    public function __construct(
        /** Its name, an IRI. */
        public string $graph,
        /** Whether anything changed. */
        public bool $changed,
        public ?string $contentHash = null,
        public ?\DateTimeImmutable $modified = null,
    ) {}

    /** @return array<string, mixed> */
    public function jsonSerialize(): array
    {
        return array_filter([
            'graph' => $this->graph,
            'changed' => $this->changed,
            'contentHash' => $this->contentHash,
            'modified' => $this->modified?->format(\DATE_RFC3339_EXTENDED),
        ], static fn(mixed $value) => $value !== null);
    }

    /** @internal */
    public static function of(mixed $answer): self
    {
        $given = \is_array($answer) ? $answer : [];
        $graph = $given['graph'] ?? null;
        $changed = $given['changed'] ?? null;
        $hash = $given['contentHash'] ?? null;
        if (!\is_string($graph) || !\is_bool($changed) || $hash !== null && !\is_string($hash)) {
            throw new ResultException('A query on a graph is answered with its name and whether it changed. The dataset answered something else.');
        }

        return new self($graph, $changed, $hash, isset($given['modified']) ? Values::date($given['modified'], 'modified') : null);
    }
}
