<?php

declare(strict_types=1);

namespace Linked\PHPStan;

use Linked\Extension\QueryExtensions;
use Linked\Meta\LiteralType;
use Linked\Meta\NodeShape;
use Linked\Meta\PropertyShape;
use Linked\Meta\ValueKind;
use Linked\Ontology\Xsd;
use Linked\PackageRegistry;
use Linked\Prefix;
use Linked\Query\AnyExpression;
use Linked\Query\BooleanExpression;
use Linked\Query\ContextLiterals;
use Linked\Query\ContextNode;
use Linked\Query\ContextNodes;
use Linked\Query\DateExpression;
use Linked\Query\ListValue;
use Linked\Query\LiteralSet;
use Linked\Query\Many;
use Linked\Query\NumberExpression;
use Linked\Query\One;
use Linked\Query\StringExpression;
use Linked\Query\TypedExpression;
use Linked\Result\Row;
use Linked\Shape;
use Linked\Shapes;
use Linked\TypedLiteral;
use PHPStan\Reflection\ClassReflection;
use PHPStan\Reflection\PropertiesClassReflectionExtension;
use PHPStan\Reflection\PropertyReflection;
use PHPStan\Type\Accessory\AccessoryArrayListType;
use PHPStan\Type\ArrayType;
use PHPStan\Type\BooleanType;
use PHPStan\Type\FloatType;
use PHPStan\Type\Generic\GenericObjectType;
use PHPStan\Type\IntegerType;
use PHPStan\Type\MixedType;
use PHPStan\Type\ObjectType;
use PHPStan\Type\StringType;
use PHPStan\Type\Type;
use PHPStan\Type\TypeCombinator;
use PHPStan\Type\UnionType;

/**
 * Tells PHPStan what `$p->name` is in a query, and `$row->name` in its answer: the properties of a shape are
 * the properties of the objects that stand for its nodes.
 */
final class ShapePropertiesExtension implements PropertiesClassReflectionExtension
{
    private const NODES = [One::class, Many::class, ContextNode::class, ContextNodes::class];

    public function hasProperty(ClassReflection $classReflection, string $propertyName): bool
    {
        return $classReflection->getName() === Row::class || $this->property($classReflection, $propertyName) !== null;
    }

    public function getProperty(ClassReflection $classReflection, string $propertyName): PropertyReflection
    {
        if ($classReflection->getName() === Row::class) {
            return new ShapePropertyReflection($classReflection, self::typeInRow(self::shape($classReflection), $propertyName));
        }
        $property = $this->property($classReflection, $propertyName) ?? throw new \LogicException('No property ' . $propertyName);

        return new ShapePropertyReflection($classReflection, self::type($property, $classReflection->getName()));
    }

    private function property(ClassReflection $class, string $name): ?PropertyShape
    {
        return \in_array($class->getName(), self::NODES, true) ? self::shape($class)?->member($name) : null;
    }

    private static function shape(ClassReflection $class): ?NodeShape
    {
        foreach ($class->getActiveTemplateTypeMap()->getType('TShape')?->getObjectClassNames() ?? [] as $name) {
            // @phpstan-ignore phpstanApi.runtimeReflection (the library reads the attributes, and for that loads the class)
            if (is_a($name, Shape::class, true)) {
                return self::read($name);
            }
        }

        return null;
    }

    /**
     * The program does not run, so the prefixes and packages it registers at start-up are not there.
     *
     * @param class-string<Shape> $class
     */
    private static function read(string $class): NodeShape
    {
        Prefix::tolerateUnknown(true);
        PackageRegistry::tolerateUnknown(true);
        try {
            return Shapes::of($class);
        } finally {
            Prefix::tolerateUnknown(false);
            PackageRegistry::tolerateUnknown(false);
        }
    }

    /** @param string $owner what the property is read off: something with many nodes gives many values */
    private static function type(PropertyShape $property, string $owner): Type
    {
        if ($property->list !== null) {
            return new ObjectType(ListValue::class);
        }
        $isContext = $owner === ContextNode::class || $owner === ContextNodes::class;
        $isMany = $property->isMany() || $owner === Many::class || $owner === ContextNodes::class;
        if ($property->isRelation()) {
            $class = match (true) {
                $isContext => $isMany ? ContextNodes::class : ContextNode::class,
                default => $isMany ? Many::class : One::class,
            };

            return new GenericObjectType($class, [new ObjectType($property->valueShape ?? Shape::class)]);
        }
        $extension = $isContext ? null : QueryExtensions::datatype($property->datatype);
        $expression = new ObjectType($extension->expression ?? self::expression($property->literalType));

        return match (true) {
            !$isMany => $expression,
            $isContext => new ObjectType(ContextLiterals::class),
            $extension !== null && $extension->set !== LiteralSet::class => new ObjectType($extension->set),
            $extension !== null => new GenericObjectType(LiteralSet::class, [new ObjectType($extension->value), new ObjectType(TypedExpression::class)]),
            default => new GenericObjectType(LiteralSet::class, [self::value($property->literalType), $expression]),
        };
    }

    /** What a row has under a name. One that the shape does not have was given by the query, and may be anything. */
    private static function typeInRow(?NodeShape $shape, string $name): Type
    {
        if ($name === 'id') {
            return new StringType();
        }
        $property = $shape?->member($name);
        if ($property === null) {
            return new MixedType();
        }
        $one = match (true) {
            $property->enum !== null => new ObjectType($property->enum),
            $property->list === ValueKind::Nodes => new GenericObjectType(Row::class, [new ObjectType(Shape::class)]),
            $property->list === ValueKind::Anything, $property->list === null && $property->mayLeadToLiterals() && $property->isRelation() => new MixedType(),
            $property->list === null && $property->isRelation() => new GenericObjectType(Row::class, [new ObjectType($property->valueShape ?? Shape::class)]),
            default => self::literal($property),
        };

        return $property->list !== null || $property->isMany()
            ? TypeCombinator::intersect(new ArrayType(new IntegerType(), $one), new AccessoryArrayListType())
            : TypeCombinator::addNull($one);
    }

    private static function literal(PropertyShape $property): Type
    {
        return match (Xsd::tryFrom($property->datatype ?? '')) {
            Xsd::integer, Xsd::long => new IntegerType(),
            Xsd::decimal, Xsd::float, Xsd::double => new FloatType(),
            Xsd::date, Xsd::dateTime => new ObjectType(\DateTimeImmutable::class),
            default => $property->literalType === LiteralType::Typed ? new ObjectType(QueryExtensions::datatype($property->datatype)->value ?? TypedLiteral::class) : self::value($property->literalType),
        };
    }

    /** @return class-string */
    private static function expression(LiteralType $type): string
    {
        return match ($type) {
            LiteralType::String => StringExpression::class,
            LiteralType::Number => NumberExpression::class,
            LiteralType::Boolean => BooleanExpression::class,
            LiteralType::Date => DateExpression::class,
            LiteralType::Typed => TypedExpression::class,
            LiteralType::Any => AnyExpression::class,
        };
    }

    private static function value(LiteralType $type): Type
    {
        return match ($type) {
            LiteralType::String => new StringType(),
            LiteralType::Number => new UnionType([new IntegerType(), new FloatType()]),
            LiteralType::Boolean => new BooleanType(),
            LiteralType::Date => new ObjectType(\DateTimeInterface::class),
            LiteralType::Typed => new ObjectType(TypedLiteral::class),
            LiteralType::Any => new MixedType(),
        };
    }
}
