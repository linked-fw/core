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
    /**
     * @param NodeShape<TShape>                 $shape
     * @param list<Field>                       $fields
     * @param list<array{string, 'ASC'|'DESC'}> $orderBy label and direction
     */
    public function __construct(
        public NodeShape $shape,
        public array $fields,
        public ?int $limit = null,
        public ?int $offset = null,
        public array $orderBy = [],
    ) {}
}
