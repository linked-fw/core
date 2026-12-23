<?php

declare(strict_types=1);

namespace Linked;

use Linked\Attribute\LinkedShape;
use Linked\Attribute\Property;

/** One cell of an ordered `rdf:List`. A property with `list:` has the first cell as its value. */
#[LinkedShape(targetClass: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#List', name: 'List', package: '@_linked/core')]
final class RdfList extends Shape
{
    private const NIL = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#nil';

    #[Property(path: new Node('http://www.w3.org/1999/02/22-rdf-syntax-ns#first'), maxCount: 1)]
    public mixed $first;

    #[Property(path: new Node('http://www.w3.org/1999/02/22-rdf-syntax-ns#rest'), contains: true)]
    public ?RdfList $rest;

    /**
     * An ordered list as the value of a property that is not declared with `list:`. One that is takes a
     * plain array.
     *
     * @param list<mixed> $items
     * @param string|null $base  the cells get the IRIs `{base}.0`, `{base}.1`, …; without it they are blank
     *
     * @return Node|NodeDescription<RdfList>
     */
    public static function of(array $items, ?string $base = null): Node|NodeDescription
    {
        $list = new Node(self::NIL);
        foreach (array_reverse($items, true) as $index => $item) {
            $list = self::node([
                ...($base === null ? [] : ['id' => $base . '.' . $index]),
                'first' => $item,
                'rest' => $list,
            ]);
        }

        return $list;
    }
}
