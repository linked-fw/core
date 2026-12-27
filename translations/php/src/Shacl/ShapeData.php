<?php

declare(strict_types=1);

namespace Linked\Shacl;

use Linked\Exception\ShapeException;
use Linked\Meta;
use Linked\Meta\PathOperator;
use Linked\Meta\PropertyPath;
use Linked\Model\NodeData;
use Linked\Node;
use Linked\NodeDescription;
use Linked\Query\MutationData;
use Linked\Query\Validator;
use Linked\RdfList;
use Linked\Shape;
use Linked\Shapes;
use Linked\Text\JavaScriptPattern;

/**
 * A shape as the data of a create of {@see NodeShape}: what a store gets of it.
 *
 * Its Turtle, its hash and its sync all start here.
 *
 * @internal
 *
 * @phpstan-type Data array<string, mixed>
 */
final readonly class ShapeData
{
    private const LEFT_OUT_EMPTY = ['ignoredProperties', 'message', 'targetSubjectsOf'];
    private const NIL = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#nil';

    /**
     * @param Data             $declared    the shape as it is declared
     * @param array<int, Data> $constraints the shapes that are made for what it owns, each with its `__id`
     */
    private function __construct(
        public string $iri,
        public array $declared,
        public array $constraints,
    ) {}

    /** @param class-string<Shape>|Meta\NodeShape|NodeDescription<NodeShape> $shape */
    public static function of(string|Meta\NodeShape|NodeDescription $shape): self
    {
        if ($shape instanceof NodeDescription) {
            return self::given($shape);
        }
        $shape = \is_string($shape) ? Shapes::of($shape) : $shape;
        if ($shape->catalog !== null) {
            throw new ShapeException(\sprintf('%s is of a catalog, which keeps what queries need and not all that was given. Write the data it was made from: Shacl\NodeShape::node([…]).', $shape->name));
        }
        $properties = [];
        foreach ($shape->properties as $property) {
            $properties[$property->label] ??= self::property($property, $shape->id . '.' . $property->label);
        }

        return new self($shape->id, [
            ...self::present([
                'targetClass' => self::node($shape->targetClass),
                'description' => self::text($shape->description),
                'extends' => $shape->parent === null || $shape->parent->isRoot() ? null : new Node($shape->parent->id),
                'dependent' => $shape->dependent ?: null,
                'sharedTargetClass' => $shape->sharedTargetClass ?: null,
                'closed' => $shape->closed,
                'ignoredProperties' => $shape->ignoredProperties === [] ? null : array_map(self::node(...), $shape->ignoredProperties),
            ]),
            'properties' => array_values($properties),
        ], self::constraints($shape));
    }

    /**
     * The IRIs of the constraints that are made for what a shape owns.
     *
     * @return list<string>
     */
    public static function constraintIris(Meta\NodeShape $shape): array
    {
        return array_map(static fn(Meta\PropertyShape $property) => self::constraintIri($shape, $property), self::owning($shape));
    }

    /** @return Data the shape with its constraints */
    public function complete(): array
    {
        return $this->constraints === [] ? $this->declared : [...$this->declared, 'generatedShapes' => $this->constraints];
    }

    /**
     * Data of a node shape, checked like that of any create.
     *
     * @param Data $data
     */
    public static function checked(array $data, string $iri): NodeData
    {
        unset($data['__id']);
        $node = MutationData::read($data, Shapes::of(NodeShape::class))->withId($iri);
        Validator::check($node, isComplete: true);

        return $node;
    }

    /** @param NodeDescription<NodeShape> $description */
    private static function given(NodeDescription $description): self
    {
        $data = $description->data;
        $id = $data['id'] ?? $data['__id'] ?? null;
        $iri = $id instanceof Node ? $id->id : $id;
        if ($description->shape !== NodeShape::class || !\is_string($iri) || $iri === '') {
            throw new ShapeException('A shape given as data is a NodeShape with an id: Shacl\NodeShape::node([\'id\' => \'https://…\', …]).');
        }
        unset($data['id'], $data['__id']);

        /** @var Data $data */
        return new self($iri, self::asDeclared($data), []);
    }

    /**
     * Data as a declaration would give it: patterns as JavaScript stores them, and nothing that says nothing.
     *
     * @template TKey of array-key
     *
     * @param array<TKey, mixed> $data
     *
     * @return array<TKey, mixed>
     */
    private static function asDeclared(array $data, bool $isProperty = false): array
    {
        foreach ($data as $name => $value) {
            $isNothing = match ($value) {
                '' => !\in_array($name, ['hasValue', 'defaultValue', 'pattern'], true),
                [] => \in_array($name, self::LEFT_OUT_EMPTY, true) || $name === 'properties' && $isProperty,
                false => \in_array($name, ['dependent', 'sharedTargetClass', 'contains'], true),
                default => \in_array($name, ['andShapes', 'xoneShapes'], true) && $value instanceof Node && $value->id === self::NIL,
            };
            if ($isNothing) {
                unset($data[$name]);
            }
        }
        if (\is_string($data['pattern'] ?? null)) {
            $data['pattern'] = JavaScriptPattern::source($data['pattern']);
        }
        if (\is_array($data['properties'] ?? null)) {
            $data['properties'] = array_map(static fn(mixed $item) => match (true) {
                \is_array($item) => self::asDeclared($item, isProperty: true),
                $item instanceof NodeDescription => new NodeDescription($item->shape, self::asDeclared($item->data, isProperty: true)),
                default => $item,
            }, $data['properties']);
        }

        return $data;
    }

    /** @return Data */
    private static function property(Meta\PropertyShape $property, string $iri): array
    {
        return self::present([
            '__id' => $iri,
            'path' => self::path($property->path ?? throw new ShapeException($property->describe() . ' has no path.')),
            'label' => $property->label,
            'nodeKind' => self::node($property->nodeKind?->value),
            'datatype' => self::node($property->datatype),
            'minCount' => $property->minCount,
            'maxCount' => $property->maxCount,
            'name' => self::text($property->name),
            'description' => self::text($property->description),
            'order' => $property->order,
            'group' => self::node($property->group),
            'displayRank' => $property->displayRank,
            'displayHidden' => $property->displayHidden,
            'class' => self::node($property->class),
            'in' => $property->in,
            'equalsConstraint' => self::node($property->equals),
            'disjoint' => self::node($property->disjoint),
            'lessThan' => self::node($property->lessThan),
            'lessThanOrEquals' => self::node($property->lessThanOrEquals),
            'minInclusive' => $property->minInclusive,
            'maxInclusive' => $property->maxInclusive,
            'minExclusive' => $property->minExclusive,
            'maxExclusive' => $property->maxExclusive,
            'minLength' => $property->minLength,
            'maxLength' => $property->maxLength,
            'pattern' => self::text($property->pattern),
            // SHACL has these only.
            'flags' => self::text(implode('', array_filter(['i', 'm', 's'], static fn(string $flag) => str_contains($property->patternFlags ?? '', $flag)))),
            'languageIn' => $property->languageIn === null ? null : RdfList::of($property->languageIn, $iri . '.languageIn'),
            'uniqueLang' => $property->uniqueLang,
            'hasValue' => $property->hasValue,
            'defaultValue' => $property->defaultValue,
            'valueShape' => self::node($property->valueShapeIri()),
            'contains' => $property->contains ?: null,
            'deactivated' => $property->deactivated,
        ]);
    }

    /** @return Node|NodeDescription<PathNode>|NodeDescription<PathList> */
    private static function path(PropertyPath $path): Node|NodeDescription
    {
        $steps = $path->steps;

        return match ($path->operator) {
            PathOperator::Iri, PathOperator::Name => new Node($path->toIri()),
            PathOperator::Sequence => \count($steps) === 1 ? self::path($steps[0]) : self::pathList($steps),
            PathOperator::Alternative => \count($steps) === 1 ? self::path($steps[0]) : PathNode::node(['alternativePath' => self::pathList($steps)]),
            PathOperator::Inverse => PathNode::node(['inversePath' => self::path($steps[0])]),
            PathOperator::ZeroOrMore => PathNode::node(['zeroOrMorePath' => self::path($steps[0])]),
            PathOperator::OneOrMore => PathNode::node(['oneOrMorePath' => self::path($steps[0])]),
            PathOperator::ZeroOrOne => PathNode::node(['zeroOrOnePath' => self::path($steps[0])]),
            PathOperator::Negated => throw new ShapeException(\sprintf('The path %s cannot be stored: SHACL has no form for "every property but these" (`!`).', $path->canonical())),
        };
    }

    /**
     * @param list<PropertyPath> $steps
     *
     * @return Node|NodeDescription<PathList>
     */
    private static function pathList(array $steps): Node|NodeDescription
    {
        return array_reduce(
            array_reverse($steps),
            static fn(Node|NodeDescription $rest, PropertyPath $step) => PathList::node(['first' => self::path($step), 'rest' => $rest]),
            new Node(self::NIL),
        );
    }

    /**
     * An owned node has one owner. For each property that owns its values, a shape of its own says so of
     * every value.
     *
     * @return list<Data>
     */
    private static function constraints(Meta\NodeShape $shape): array
    {
        return array_map(static function (Meta\PropertyShape $property) use ($shape): array {
            $iri = self::constraintIri($shape, $property);
            $predicate = new Node($property->path?->toIri() ?? '');

            return [
                '__id' => $iri,
                'generated' => true,
                'targetObjectsOf' => [$predicate],
                'properties' => [[
                    '__id' => $iri . '.owners',
                    'label' => 'owners',
                    'path' => PathNode::node(['inversePath' => $predicate]),
                    'qualifiedValueShape' => NodeShape::node(['class' => new Node((string) $shape->targetClass)]),
                    'qualifiedMaxCount' => 1,
                ]],
            ];
        }, self::owning($shape));
    }

    /**
     * The properties that get a constraint: their path is one property, and the shape has a class to know
     * the owners by.
     *
     * @return list<Meta\PropertyShape>
     */
    private static function owning(Meta\NodeShape $shape): array
    {
        return $shape->targetClass === null ? [] : array_values(array_filter(
            $shape->properties,
            static fn(Meta\PropertyShape $property) => $property->contains && $property->valueShape !== null && $property->path?->steps === [],
        ));
    }

    private static function constraintIri(Meta\NodeShape $shape, Meta\PropertyShape $property): string
    {
        return $shape->id . '.' . $property->label . '.singleOwner';
    }

    /** @return ($iri is null ? null : Node) */
    private static function node(?string $iri): ?Node
    {
        return $iri === null ? null : new Node($iri);
    }

    private static function text(?string $text): ?string
    {
        return $text === '' ? null : $text;
    }

    /**
     * @param Data $data
     *
     * @return Data
     */
    private static function present(array $data): array
    {
        return array_filter($data, static fn(mixed $value) => $value !== null);
    }
}
