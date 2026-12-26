<?php

declare(strict_types=1);

namespace Linked\Model;

use Linked\Meta\NodeShape;
use Linked\Shape;

/**
 * What is selected of the nodes a relation leads to.
 *
 * @template-covariant TShape of Shape = Shape
 */
final readonly class Selection
{
    public int $depth;

    /**
     * @param NodeShape<TShape>                 $shape
     * @param list<Field>                       $fields
     * @param list<array{string, 'ASC'|'DESC'}> $orderBy       label and direction
     * @param bool                              $isOfComponent whether a component says so, with preloadFor()
     * @param list<Scope>                       $scopes        those of the fields
     */
    public function __construct(
        public NodeShape $shape,
        public array $fields,
        public ?int $limit = null,
        public ?int $offset = null,
        public array $orderBy = [],
        public bool $isOfComponent = false,
        public array $scopes = [],
    ) {
        $this->depth = Depth::above(...$fields);
    }

    /**
     * The same with some of it changed; what is null stays.
     *
     * @param list<array{string, 'ASC'|'DESC'}>|null $orderBy
     *
     * @return self<TShape>
     */
    public function with(?int $limit = null, ?int $offset = null, ?array $orderBy = null, bool $isOfComponent = false): self
    {
        return new self(
            $this->shape,
            $this->fields,
            $limit ?? $this->limit,
            $offset ?? $this->offset,
            $orderBy ?? $this->orderBy,
            $isOfComponent || $this->isOfComponent,
            $this->scopes,
        );
    }
}
