<?php

declare(strict_types=1);

namespace Linked\Encoding;

use Linked\Exception\QueryException;
use Linked\Meta\NodeShape;
use Linked\Model\Path;
use Linked\Model\Scope;

/**
 * Where in a query something is written: the nodes that paths can start at, from the innermost to that of the query.
 *
 * @internal
 */
final readonly class Scopes
{
    /**
     * @param NodeShape   $shape  of the innermost node
     * @param list<Scope> $scopes those that mean this node; several where fields or conditions were put together
     */
    private function __construct(
        public NodeShape $shape,
        private array $scopes,
        private ?self $outer = null,
        private bool $isLoose = false,
    ) {}

    /** @param list<Scope> $scopes */
    public static function of(NodeShape $shape, array $scopes = []): self
    {
        return new self($shape, $scopes);
    }

    /**
     * To compare what is not in a query yet: paths of nodes around it are told apart, and not refused.
     *
     * @param list<Scope> $scopes
     */
    public static function loose(NodeShape $shape, array $scopes): self
    {
        return new self($shape, $scopes, isLoose: true);
    }

    /** @param list<Scope> $scopes */
    public function inside(NodeShape $shape, array $scopes): self
    {
        return new self($shape, $scopes, $this, $this->isLoose);
    }

    /**
     * The steps to the node that a path starts at, and the shape of that one.
     *
     * @return array{list<string>, NodeShape|null}
     */
    public function start(Path $path): array
    {
        $steps = [];
        for ($at = $this; $at !== null; $at = $at->outer) {
            if ($path->scope === null || \in_array($path->scope, $at->scopes, true)) {
                return [$steps, $at->shape];
            }
            $steps[] = '^';
        }

        return $this->isLoose ? [['^' . spl_object_id($path->scope)], null] : throw new QueryException(\sprintf(
            '%s is of another query, or of a closure whose nodes are not around this place. Use the argument of the closure it stands in, or of one around that.',
            $path->segments === [] ? 'A node' : '"' . $path->labels() . '"',
        ));
    }
}
