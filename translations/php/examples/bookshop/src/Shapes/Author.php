<?php

declare(strict_types=1);

namespace Bookshop\Shapes;

use Bookshop\Shop;
use Linked\Attribute\LinkedShape;
use Linked\Attribute\LiteralProperty;
use Linked\Attribute\ObjectProperty;
use Linked\Node;
use Linked\Ontology\Shacl;
use Linked\Shape;

#[LinkedShape(targetClass: Shop::Author)]
final class Author extends Shape
{
    #[LiteralProperty(path: Shop::name, maxLength: 80)]
    public string $name;

    #[ObjectProperty(path: Shop::website, nodeKind: Shacl::IRI)]
    public ?Node $website;
}
