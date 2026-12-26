<?php

declare(strict_types=1);

namespace Linked;

use Linked\Exception\ShapeException;
use Linked\Meta\NodeShape;
use Linked\Meta\RootShape;
use Linked\Meta\ShapeReader;
use Linked\Text\CodeUnits;

/**
 * Every shape the program knows, in the order they were registered, the built-in ones first.
 *
 * A shape is registered when it is first used. Register all of yours at start-up when something has to
 * find them without naming them: to list or sync them, or to look one up by IRI or by class.
 */
final class Shapes
{
    /**
     * Those that describe shapes and graphs themselves. A sync writes them too, and every catalog has them.
     *
     * @internal
     */
    public const BUILT_IN = [
        Shape::class,
        Shacl\NodeShape::class,
        Shacl\PropertyShape::class,
        RdfList::class,
        Shacl\PathNode::class,
        Shacl\PathList::class,
        Shacl\PropertyGroup::class,
        Graph\OntologySync::class,
        Graph\NamedGraph::class,
        Graph\OntologyGraph::class,
        Graph\ShapesGraph::class,
        Graph\ComponentsGraph::class,
        Graph\DraftGraph::class,
    ];

    /** @var array<class-string<Shape>, NodeShape> every shape read so far */
    private static array $read = [];

    /** @var array<string, class-string<Shape>> by IRI, without the built-in ones */
    private static array $registered = [];

    /**
     * Adds shapes in the order given, and behind them the shapes they extend.
     *
     * @param class-string<Shape> ...$classes
     */
    public static function register(string ...$classes): void
    {
        $shapes = array_map(self::read(...), array_values($classes));
        array_walk($shapes, self::add(...));
        foreach ($shapes as $shape) {
            foreach ($shape->superShapes() as $parent) {
                self::add($parent);
            }
        }
    }

    /**
     * Registers every shape in a directory: each class with `#[LinkedShape]`, wherever it is in a file. The
     * classes are registered in the order of their names, and are loaded for it. One that cannot be loaded is an
     * error: a sync that knows only some of the shapes would delete the others from the store.
     *
     *     Shapes::discover(__DIR__ . '/Shapes', namespace: 'Acme\Shapes');
     *
     * @param string $namespace the PHP namespace of the directory
     *
     * @return list<class-string<Shape>> the classes found
     */
    public static function discover(string $directory, string $namespace): array
    {
        if (!is_dir($directory)) {
            throw new ShapeException(\sprintf('There is no directory "%s" to find shapes in.', $directory));
        }
        $found = [];
        $files = new \RecursiveDirectoryIterator($directory, \FilesystemIterator::SKIP_DOTS | \FilesystemIterator::FOLLOW_SYMLINKS);
        /** @var \SplFileInfo $file */
        foreach (new \RecursiveIteratorIterator($files) as $file) {
            foreach ($file->getExtension() === 'php' ? self::declaredIn($file->getPathname()) : [] as $class) {
                if (!str_starts_with($class, trim($namespace, '\\') . '\\')) {
                    throw new ShapeException(\sprintf('%s declares %s, which is not in the namespace %s.', $file->getPathname(), $class, trim($namespace, '\\')));
                }
                if (!class_exists($class)) {
                    throw new ShapeException(\sprintf('%s declares %s, but that class cannot be loaded. Check the autoloading: the file is named after the class, and `composer dump-autoload` has run.', $file->getPathname(), $class));
                }
                // One that has no attribute is not passed over: reading it says what is missing.
                if (is_subclass_of($class, Shape::class)) {
                    $found[] = $class;
                }
            }
        }
        $found = array_values(array_unique($found));
        sort($found, \SORT_STRING);
        self::register(...$found);

        return $found;
    }

    /**
     * The classes of a file that uses the attributes of a shape. Read from its text: a file can hold anything, a
     * script included, and only what has a shape is loaded.
     *
     * @return list<string>
     */
    private static function declaredIn(string $file): array
    {
        $code = @file_get_contents($file);
        if ($code === false) {
            throw new ShapeException(\sprintf('%s cannot be read.', $file));
        }
        $tokens = array_values(array_filter(\PhpToken::tokenize($code), static fn(\PhpToken $token) => !$token->isIgnorable()));
        $namespace = '';
        $classes = [];
        $isOfShapes = false;
        foreach ($tokens as $index => $token) {
            $next = $tokens[$index + 1] ?? null;
            if ($token->is(\T_NAMESPACE) && $next?->is([\T_STRING, \T_NAME_QUALIFIED]) === true) {
                $namespace = $next->text . '\\';
            } elseif ($token->is(\T_CLASS) && $next?->is(\T_STRING) === true && ($tokens[$index - 1] ?? null)?->is(\T_DOUBLE_COLON) !== true) {
                $classes[] = $namespace . $next->text;
            } elseif ($token->is([\T_STRING, \T_NAME_QUALIFIED, \T_NAME_FULLY_QUALIFIED])) {
                $isOfShapes = $isOfShapes || preg_match('/(^|\\\\)(LinkedShape|LiteralProperty|ObjectProperty|LinkedProperty|DisallowProperty)$/D', $token->text) === 1;
            }
        }

        return $isOfShapes ? $classes : [];
    }

    /**
     * Runs something with only the given shapes registered, besides the built-in ones. What was registered
     * before is there again afterwards. For tests, and to sync a part of the shapes.
     *
     * @template T
     *
     * @param list<class-string<Shape>> $classes
     * @param \Closure(): T             $run
     *
     * @return T
     */
    public static function with(array $classes, \Closure $run): mixed
    {
        $before = self::$registered;
        self::$registered = [];
        try {
            self::register(...$classes);

            return $run();
        } finally {
            self::$registered = $before;
        }
    }

    /**
     * The shape that a class declares.
     *
     * @template T of Shape
     *
     * @param class-string<T> $class
     *
     * @return NodeShape<T>
     */
    public static function of(string $class): NodeShape
    {
        /** @var NodeShape<T> $shape it was read from that class */
        $shape = self::read($class);
        if ((self::$registered[$shape->id] ?? null) !== $class && !self::isBuiltIn($shape)) {
            self::register($class);
        }

        return $shape;
    }

    /**
     * The IRI of a shape, without reading its properties.
     *
     * @param class-string<Shape> $class
     */
    public static function iriOf(string $class): string
    {
        return self::$read[$class]->id
            ?? ($class === Shape::class ? self::read($class)->id : ShapeReader::iri($class));
    }

    /** A shape by its IRI, among those registered. */
    public static function byIri(string $iri): NodeShape
    {
        return self::tryByIri($iri) ?? throw new ShapeException(\sprintf(
            'No registered shape is called <%s>. Register its class at start-up: Shapes::register(Person::class).',
            $iri,
        ));
    }

    public static function tryByIri(string $iri): ?NodeShape
    {
        return self::byIris()[$iri] ?? null;
    }

    /** @return list<NodeShape> */
    public static function all(): array
    {
        return array_values(self::byIris());
    }

    /**
     * The shapes that extend a shape, those nearest to it first.
     *
     * For the root shape that would be all of them; the answer is none, as in every Linked library.
     *
     * @param class-string<Shape>|NodeShape $shape
     *
     * @return list<NodeShape>
     */
    public static function extending(string|NodeShape $shape): array
    {
        $shape = \is_string($shape) ? self::of($shape) : $shape;
        $all = $shape->catalog?->all() ?? self::all();
        $found = [];
        for ($level = $shape->isRoot() ? [] : [$shape]; $level !== []; $level = $next) {
            $next = [];
            foreach ($level as $parent) {
                array_push($next, ...array_filter($all, static fn(NodeShape $other) => $other->parent?->id === $parent->id));
            }
            array_push($found, ...$next);
        }

        return $found;
    }

    /**
     * The shapes that describe the instances of an RDF class, sorted by IRI. One that extends another of them
     * is left out.
     *
     * @return list<NodeShape>
     */
    public static function describing(string|NodeReference $targetClass): array
    {
        $iri = $targetClass instanceof NodeReference ? $targetClass->iri() : Prefix::toFull($targetClass);

        return self::nearest(self::all(), $iri);
    }

    /**
     * @internal {@see describing()}, among other shapes
     *
     * @param list<NodeShape> $shapes
     *
     * @return list<NodeShape>
     */
    public static function nearest(array $shapes, string $targetClass): array
    {
        $matches = array_filter($shapes, static fn(NodeShape $shape) => $shape->targetClass === $targetClass);

        return self::sorted(array_filter(
            $matches,
            static fn(NodeShape $shape) => array_filter($matches, static fn(NodeShape $other) => $shape->isSubShapeOf($other)) === [],
        ));
    }

    /** @return list<string> the names of the packages that have shapes, sorted */
    public static function packages(): array
    {
        $names = array_map(static fn(NodeShape $shape) => $shape->package?->name, array_filter(self::all(), self::isPublished(...)));

        return CodeUnits::sort(array_values(array_unique(array_filter($names, \is_string(...)))));
    }

    /**
     * The shapes of a package, sorted by IRI. Core's own package has the built-in ones only.
     *
     * @return list<NodeShape>
     */
    public static function ofPackage(string $name): array
    {
        return self::sorted(array_filter(self::all(), static fn(NodeShape $shape) => $shape->package?->name === $name && self::isPublished($shape)));
    }

    /** Whether the library brings the shape itself. */
    public static function isBuiltIn(NodeShape $shape): bool
    {
        return \in_array($shape->class, self::BUILT_IN, true);
    }

    /**
     * Whether listings by package and syncs count the shape. One that says it is of core's package, but is not
     * built in, stands for a shape of core that they already have.
     *
     * @internal
     */
    public static function isPublished(NodeShape $shape): bool
    {
        return self::isBuiltIn($shape) || $shape->package?->name !== PackageRegistry::core()->name;
    }

    /** @return array<string, NodeShape> */
    private static function byIris(): array
    {
        $shapes = [];
        // A registered shape with the IRI of a built-in one takes its place.
        foreach ([...self::BUILT_IN, ...self::$registered] as $class) {
            $shape = self::read($class);
            $shapes[$shape->id] = $shape;
        }

        return $shapes;
    }

    private static function add(NodeShape $shape): void
    {
        if ($shape->class === null || self::isBuiltIn($shape)) {
            return;
        }
        $known = self::$registered[$shape->id] ??= $shape->class;
        if ($known !== $shape->class) {
            throw new ShapeException(\sprintf('%s and %s both have the shape IRI %s. Give one another name: #[LinkedShape(name: \'…\')].', $known, $shape->class, $shape->id));
        }
    }

    /**
     * @internal {@see of()} registers the shape too
     *
     * @param class-string $class
     */
    public static function read(string $class): NodeShape
    {
        if (!is_a($class, Shape::class, true)) {
            throw new ShapeException(\sprintf('%s is no shape: it does not extend %s.', $class, Shape::class));
        }

        return self::$read[$class] ??= $class === Shape::class ? RootShape::create() : ShapeReader::read($class);
    }

    /**
     * @param array<NodeShape> $shapes
     *
     * @return list<NodeShape>
     */
    private static function sorted(array $shapes): array
    {
        usort($shapes, static fn(NodeShape $a, NodeShape $b) => CodeUnits::compare($a->id, $b->id));

        return $shapes;
    }
}
