<?php

declare(strict_types=1);

namespace Linked\Result;

use Linked\Exception\ResultException;
use Linked\Node;

/** The answer to a delete. */
final readonly class DeleteResult implements \JsonSerializable
{
    /**
     * @internal
     *
     * @param list<Node> $deleted
     * @param list<Node> $failed
     */
    public function __construct(
        /** The nodes that the delete named. Of a delete by a condition, or of all, none: it is not said which they were. */
        public array $deleted,
        public int $count,
        /** Those that could not be deleted. */
        public array $failed = [],
    ) {}

    /** @internal */
    public static function of(mixed $answer): self
    {
        // Some stores answer a delete by a condition with nothing.
        $given = \is_array($answer) ? $answer : ($answer === null ? ['deleted' => [], 'count' => 0] : []);
        $count = $given['count'] ?? null;

        return new self(
            self::nodes($given['deleted'] ?? null, 'deleted'),
            \is_int($count) && $count >= 0 ? $count : throw new ResultException('A delete is answered with the number of nodes. The dataset answered something else.', 'count'),
            self::nodes($given['failed'] ?? [], 'failed'),
        );
    }

    /** @return array<string, mixed> */
    public function jsonSerialize(): array
    {
        return ['deleted' => $this->deleted, 'count' => $this->count] + ($this->failed === [] ? [] : ['failed' => $this->failed]);
    }

    /** @return list<Node> */
    private static function nodes(mixed $nodes, string $name): array
    {
        if (!\is_array($nodes)) {
            throw new ResultException(\sprintf('A delete is answered with nodes in "%s". The dataset answered something else.', $name), $name);
        }

        return array_map(static fn(mixed $node) => Values::node($node, $name), array_values($nodes));
    }
}
