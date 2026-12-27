<?php

declare(strict_types=1);

namespace Linked;

use Linked\Meta\OntologyReader;
use Linked\Ontology\LinkedCore;
use Linked\Ontology\Registration;

/** @internal the packages {@see Package::register()} was called for */
final class PackageRegistry
{
    /** The built-in shapes belong to core's package in every language. */
    private const CORE = '@_linked/core';

    /** @var array<string, Package> by namespace prefix */
    private static array $byNamespace = [];

    /** @var array<string, Registration>|null by package and name; null before the first use, with that of Linked itself from then on */
    private static ?array $ontologies = null;

    private static bool $toleratesUnknown = false;

    public static function add(Package $package, string $namespace): void
    {
        self::$byNamespace[$namespace] = $package;
        krsort(self::$byNamespace);
    }

    public static function addOntology(Registration $ontology): void
    {
        self::$ontologies = [...self::byKey(), $ontology->packageName . "\0" . $ontology->name => $ontology];
    }

    /** @return list<Registration> */
    public static function ontologies(): array
    {
        return array_values(self::byKey());
    }

    /** @return array<string, Registration> */
    private static function byKey(): array
    {
        return self::$ontologies ??= [self::CORE . "\0core" => OntologyReader::read(LinkedCore::class, self::CORE)];
    }

    public static function byName(string $name): ?Package
    {
        foreach (self::$byNamespace as $package) {
            if ($package->name === $name) {
                return $package;
            }
        }

        return null;
    }

    /** The package with the longest namespace that holds the class. */
    public static function byNamespace(string $class): ?Package
    {
        // Reverse key order puts a sub-namespace before the namespace it is in.
        foreach (self::$byNamespace as $namespace => $package) {
            if (str_starts_with($class, $namespace)) {
                return $package;
            }
        }

        return self::$toleratesUnknown ? Package::named(strtr(substr($class, 0, (int) strrpos($class, '\\')), '\\', '.')) : null;
    }

    /** Gives each namespace without a package one of its own, for tools that read shapes without running the program. */
    public static function tolerateUnknown(bool $tolerates): void
    {
        self::$toleratesUnknown = $tolerates;
    }

    public static function core(): Package
    {
        return Package::named(self::CORE);
    }
}
