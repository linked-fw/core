<?php

declare(strict_types=1);

namespace Linked\Tool;

use Linked\Meta\NodeShape;
use Linked\Meta\RootShape;
use Linked\Model\ContextId;
use Linked\Model\Path;
use Linked\Query\ContextNode;
use Linked\Query\ContextNodes;
use Linked\Query\LiteralSet;
use Linked\Query\Many;
use Linked\Query\Members;
use Linked\Query\NodePath;
use Linked\Query\One;
use Linked\Shape;
use Linked\Shapes;

/**
 * Writes a file that is never run, only read by an editor: it lists the properties of all shapes on the
 * objects that stand for their nodes in a query, so that `$p->` completes.
 *
 * An editor does not know which shape `$p` is, so it offers the properties of every shape. PHPStan does
 * know, with `extension.neon`.
 *
 * @internal
 */
final class IdeHelper
{
    /** @param list<NodeShape> $shapes */
    public static function render(array $shapes): string
    {
        $several = new Path([Shapes::of(Shape::class)->property('type') ?? RootShape::types()]);
        $owners = [
            One::class => static fn(NodeShape $shape, string $name): object => Members::read($shape, new Path(), $name),
            Many::class => static fn(NodeShape $shape, string $name): object => Members::read($shape, $several, $name),
            ContextNode::class => static fn(NodeShape $shape, string $name): object => (new ContextNode(new ContextId('context', id: 'urn:context'), $shape))->__get($name),
            ContextNodes::class => static fn(NodeShape $shape, string $name): object => (new ContextNodes(new ContextId('context', id: 'urn:context'), $shape))->__get($name),
        ];
        $file = "<?php\n\n// Written by linked-ide-helper, for editors only. Do not load it, and do not commit it.\n\nnamespace Linked\\Query;\n";
        foreach ($owners as $owner => $read) {
            $file .= "\n/**\n" . implode('', self::properties($shapes, $read)) . ' */' . "\nclass " . self::shortName($owner) . " {}\n";
        }

        return $file;
    }

    /**
     * @param list<NodeShape>                     $shapes
     * @param \Closure(NodeShape, string): object $read
     *
     * @return list<string> doc lines
     */
    private static function properties(array $shapes, \Closure $read): array
    {
        $types = [];
        $owners = [];
        foreach ($shapes as $shape) {
            foreach ($shape->allProperties() as $property) {
                $types[$property->member][self::type($read($shape, $property->member))] = true;
                $owners[$property->member][$shape->name] = true;
            }
        }
        ksort($types);
        $lines = [];
        foreach ($types as $name => $possible) {
            $lines[] = \sprintf(" * @property-read %s \$%s %s\n", implode('|', array_keys($possible)), $name, implode(', ', array_keys($owners[$name])));
        }

        return $lines;
    }

    private static function type(object $value): string
    {
        return match (true) {
            $value instanceof NodePath, $value instanceof ContextNode, $value instanceof ContextNodes => self::shortName($value::class) . '<\\' . $value->toShape()?->class . '>',
            $value instanceof LiteralSet => self::shortName($value::class) . '<mixed, ' . self::shortName($value->min()::class) . '>',
            default => self::shortName($value::class),
        };
    }

    /** @param class-string $class */
    private static function shortName(string $class): string
    {
        return (new \ReflectionClass($class))->getShortName();
    }
}
