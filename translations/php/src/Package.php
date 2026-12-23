<?php

declare(strict_types=1);

namespace Linked;

use Linked\Exception\ShapeException;

/**
 * The package a shape belongs to. It gives the shape its IRI: `{base}shape/{slug}/{Name}`.
 *
 * Register a package once for the PHP namespace its shapes live in, or name it on a shape with
 * `#[LinkedShape(package: 'acme/inventory')]`.
 */
final readonly class Package
{
    public const DEFAULT_BASE_URI = 'https://linked.cm/';

    private function __construct(
        public string $name,
        public string $baseUri = self::DEFAULT_BASE_URI,
    ) {}

    /**
     * @param string      $namespace the PHP namespace of the package's shapes, sub-namespaces included
     * @param string|null $baseUri   the root of the package's own IRIs, when it is not https://linked.cm/
     */
    public static function register(string $name, string $namespace, ?string $baseUri = null): self
    {
        $package = self::named($name);
        if ($baseUri !== null) {
            $package = new self($name, rtrim($baseUri, '/') . '/');
        }
        PackageRegistry::add($package, trim($namespace, '\\') . '\\');

        return $package;
    }

    /** A package by name: the registered one, else one under the default base. */
    public static function named(string $name): self
    {
        return PackageRegistry::byName($name) ?? new self($name);
    }

    /** @param class-string $class */
    public static function ofClass(string $class): self
    {
        return PackageRegistry::byNamespace($class) ?? throw new ShapeException(\sprintf(
            '%s belongs to no package, so it has no IRI. Register one for its namespace, '
            . 'Package::register(\'vendor/package\', namespace: \'%s\'), or name it: #[LinkedShape(package: \'vendor/package\')].',
            $class,
            strstr($class, '\\', true) ?: $class,
        ));
    }

    /** The name as it stands in IRIs: without npm-style scope, lowercase, words joined by hyphens. */
    public function slug(): string
    {
        $name = preg_replace('~^@[^/]*/~', '', $this->name) ?? $this->name;

        return strtolower(trim(preg_replace('/[^A-Za-z0-9]+/', '-', $name) ?? $name, '-'));
    }

    public function iri(): string
    {
        return $this->baseUri . 'pkg/' . $this->slug();
    }

    public function shapeIri(string $shapeName): string
    {
        return $this->baseUri . 'shape/' . $this->slug() . '/' . $shapeName;
    }

    public function ontologyGraph(): string
    {
        return $this->iri() . '/graph/ontology';
    }

    public function shapesGraph(): string
    {
        return $this->iri() . '/graph/shapes';
    }
}
