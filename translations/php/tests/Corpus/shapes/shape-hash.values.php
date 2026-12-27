<?php

declare(strict_types=1);

use Linked\Clear;
use Linked\Node;
use Linked\RdfList;
use Linked\Shacl\PathNode;

return [
    'empty' => fn() => [],
    'strings' => fn() => ['name' => "a \"b\"\n\\ é ☕ 🎉 \u{2028} \x01"],
    'numbers' => fn() => ['a' => 0, 'b' => -0.0, 'c' => 1.5, 'd' => 1e21, 'e' => 1e-7, 'f' => -3, 'g' => 100],
    'booleans' => fn() => ['closed' => true, 'deactivated' => false],
    'dates' => fn() => ['defaultValue' => new DateTimeImmutable('2024-02-29T10:00:00.000Z')],
    'nothing' => fn() => ['a' => null, 'b' => Clear::EvenIfRequired, 'c' => [Clear::EvenIfRequired, null]],
    'keys' => fn() => ['b' => 1, 'a' => 1, 'B' => 1, '_' => 1, 'ab' => 1, "\u{FFEE}" => 1, '🎉' => 1],
    'sets' => fn() => ['message' => ['b', 'a', 'b'], 'targetSubjectsOf' => [new Node('x:2'), new Node('x:1')], 'mixed' => [10, 9, '9', true]],
    'ordered' => fn() => [
        'ignoredProperties' => [new Node('x:2'), new Node('x:1')],
        'properties' => [['__id' => 'x:p', 'in' => ['b', 'a', 'b', 1]]],
    ],
    'shapes' => fn() => ['path' => PathNode::node(['inversePath' => new Node('x:p')])],
    'cells' => fn() => ['andShapes' => RdfList::of([new Node('x:2'), new Node('x:1')], base: 'x:s.and')],
];
