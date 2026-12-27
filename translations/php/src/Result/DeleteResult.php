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
        /** The nodes that the delete named, whether they were there or not. Of a delete by a condition, or of all, none. */
        public array $deleted,
        /** How many nodes that is. 0 for a delete by a condition or of all, however many it took: a data server does not say. */
        public int $count,
        /** Those that could not be deleted. */
        public array $failed = [],
    ) {}

    /**
     * @internal
     *
     * @param list<string>|null $asked the nodes that the delete named; null for one by a condition or of all
     */
    public static function of(mixed $answer, ?array $asked = null): self
    {
        // Some stores answer a delete by a condition with nothing.
        $given = $answer === null && $asked === null ? ['deleted' => [], 'count' => 0] : $answer;
        if (!\is_array($given)) {
            throw Values::misfit($answer, 'an object with the nodes that were deleted', '');
        }
        $count = $given['count'] ?? null;

        $deleted = self::nodes($given['deleted'] ?? null, 'deleted');
        $failed = self::nodes($given['failed'] ?? [], 'failed');
        foreach ([...$deleted, ...$failed] as $node) {
            $asked === null || Values::asked($asked, $node, 'deleted');
        }

        return new self(
            $deleted,
            \is_int($count) && $count >= 0 ? $count : throw new ResultException('A delete is answered with the number of nodes. The dataset answered something else.', 'count'),
            $failed,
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
        if (!\is_array($nodes) || !array_is_list($nodes)) {
            throw new ResultException(\sprintf('A delete is answered with a list of nodes in "%s". The dataset answered something else.', $name), $name);
        }

        return array_map(static fn(mixed $node) => Values::node($node, $name), $nodes);
    }
}
