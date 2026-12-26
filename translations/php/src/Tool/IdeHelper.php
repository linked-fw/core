<?php

declare(strict_types=1);

namespace Linked\Tool;

use Linked\Extension\QueryExtensions;
use Linked\Meta\LiteralType;
use Linked\Meta\NodeShape;
use Linked\Meta\PropertyShape;
use Linked\Meta\RootShape;
use Linked\Meta\ValueKind;
use Linked\Model\ContextId;
use Linked\Model\Path;
use Linked\Ontology\Xsd;
use Linked\Query\ContextNode;
use Linked\Query\ContextNodes;
use Linked\Query\LiteralSet;
use Linked\Query\Many;
use Linked\Query\Members;
use Linked\Query\NodePath;
use Linked\Query\One;
use Linked\Shape;
use Linked\Shapes;
use Linked\TypedLiteral;

/**
 * Writes a file that is never run, only read by an editor: it lists the properties of all shapes on the
 * objects that stand for their nodes in a query, and on the rows of an answer, so that `$p->` completes.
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

        $values = static fn(NodeShape $shape, string $name): string => self::inRow($shape->member($name) ?? RootShape::types());

        return $file . "\nnamespace Linked\\Result;\n\n/**\n" . implode('', self::properties($shapes, $values)) . " */\nclass Row {}\n";
    }

    /** What a row has under the name of a property. */
    private static function inRow(PropertyShape $property): string
    {
        $isNode = $property->list === ValueKind::Nodes || $property->list === null && $property->isRelation() && !$property->mayLeadToLiterals();
        $type = match (true) {
            $property->enum !== null => '\\' . $property->enum,
            $isNode => 'Row<\\' . ($property->list === null ? $property->valueNodeShape()->class : Shape::class) . '>',
            $property->list === ValueKind::Anything, $property->isRelation() && $property->list === null => 'mixed',
            $property->literalType === LiteralType::Typed => '\\' . (QueryExtensions::datatype($property->datatype)->value ?? TypedLiteral::class),
            default => match (Xsd::tryFrom($property->datatype ?? '')) {
                Xsd::integer, Xsd::long => 'int',
                Xsd::decimal, Xsd::float, Xsd::double => 'float',
                default => match ($property->literalType) {
                    LiteralType::String => 'string',
                    LiteralType::Number => 'int|float',
                    LiteralType::Boolean => 'bool',
                    LiteralType::Date => '\\DateTimeImmutable',
                    LiteralType::Any => 'mixed',
                },
            },
        };

        return match (true) {
            $property->list !== null || $property->isMany() => "list<$type>",
            $type === 'mixed' => $type,
            default => $type . '|null',
        };
    }

    /**
     * @param list<NodeShape>                              $shapes
     * @param \Closure(NodeShape, string): (object|string) $read   what a property is read as, or its type
     *
     * @return list<string> doc lines
     */
    private static function properties(array $shapes, \Closure $read): array
    {
        $types = [];
        $owners = [];
        foreach ($shapes as $shape) {
            foreach ($shape->allProperties() as $property) {
                $value = $read($shape, $property->member);
                $types[$property->member][\is_string($value) ? $value : self::type($value)] = true;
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
            $value::class === LiteralSet::class => self::shortName($value::class) . '<mixed, ' . self::shortName($value->min()::class) . '>',
            \dirname(str_replace('\\', '/', $value::class)) !== 'Linked/Query' => '\\' . $value::class,
            default => self::shortName($value::class),
        };
    }

    /** @param class-string $class */
    private static function shortName(string $class): string
    {
        return (new \ReflectionClass($class))->getShortName();
    }
}
