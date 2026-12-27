<?php

declare(strict_types=1);

namespace Linked;

use Linked\Exception\QueryException;
use Linked\Exception\UnknownPrefixException;

/**
 * The prefixes that names like `ex:moa` are written with. The application chooses them: no ontology
 * registers one, it only suggests ({@see Package::suggestedPrefixes()}).
 */
final class Prefix
{
    private const IRI_SCHEMES = '/^(?:https?|urn|mailto|did|file|data):/i';
    /** What SPARQL and Turtle take for a prefix, or the empty one. */
    private const PREFIX = '/^(?:[A-Za-z](?:[A-Za-z0-9_.-]*[A-Za-z0-9_-])?)?$/D';
    /** The part after a prefix that is safe to write without escapes. */
    private const LOCAL = '/^(?:[A-Za-z0-9_:](?:[A-Za-z0-9_:.-]*[A-Za-z0-9_:-])?)?$/D';

    /** @var array<string, string> namespace IRIs by prefix */
    private static array $namespaces = [];

    private static bool $toleratesUnknown = false;

    /**
     * Makes these the prefixes, instead of those there were.
     *
     * @param array<string, string> $prefixes namespace IRIs by prefix, checked here for those read from a file
     */
    public static function load(array $prefixes): void
    {
        foreach ($prefixes as $prefix => $namespace) {
            if (preg_match(self::PREFIX, (string) $prefix) !== 1) {
                throw new QueryException(\sprintf('Prefix::load(): "%s" is no prefix that SPARQL and Turtle can write.', $prefix));
            }
            // @phpstan-ignore function.alreadyNarrowedType (what a file says is not what the type says)
            if (!\is_string($namespace) || $namespace === '') {
                throw new QueryException(\sprintf('Prefix::load(): the namespace of "%s" has to be an IRI.', $prefix));
            }
        }
        self::$namespaces = $prefixes;
    }

    public static function add(string $prefix, string $namespace): void
    {
        self::$namespaces[$prefix] = $namespace;
    }

    public static function delete(string $prefix): void
    {
        unset(self::$namespaces[$prefix]);
    }

    public static function clear(): void
    {
        self::$namespaces = [];
    }

    /** @return array<string, string> namespace IRIs by prefix */
    public static function toMap(): array
    {
        return self::$namespaces;
    }

    /** Whether something is an IRI already, and no prefixed name. */
    public static function isFullIri(string $value): bool
    {
        return str_contains($value, '://') || preg_match(self::IRI_SCHEMES, $value) === 1;
    }

    /** The IRI of a name: an IRI stays as it is, a prefixed name is expanded. */
    public static function toFull(string $name): string
    {
        if (self::isFullIri($name)) {
            return $name;
        }
        [$prefix, $local] = self::split($name);
        if ($prefix === null) {
            throw new UnknownPrefixException($name, $name);
        }
        if (self::$toleratesUnknown && !isset(self::$namespaces[$prefix])) {
            return $name;
        }

        return (self::$namespaces[$prefix] ?? throw new UnknownPrefixException($prefix, $name, self::suggested($prefix))) . $local;
    }

    /** The namespace that a registered ontology suggests the prefix for. */
    private static function suggested(string $prefix): ?string
    {
        return array_column(Package::suggestedPrefixes(), 'namespace', 'prefix')[$prefix] ?? null;
    }

    /** The prefixed name of an IRI, or null when no prefix fits or the rest cannot stand behind one. */
    public static function toPrefixed(string $iri): ?string
    {
        $prefixes = [];
        foreach (self::$namespaces as $prefix => $namespace) {
            $prefixes[$namespace] = (string) $prefix;
        }
        foreach ($prefixes as $namespace => $prefix) {
            if (str_starts_with($iri, $namespace)) {
                $local = substr($iri, \strlen($namespace));

                return preg_match(self::LOCAL, $local) === 1 ? $prefix . ':' . $local : null;
            }
        }

        return null;
    }

    public static function toPrefixedIfPossible(string $iri): string
    {
        return self::toPrefixed($iri) ?? $iri;
    }

    /**
     * @internal
     *
     * The IRI of a prefixed name whose prefix is known; any other string as it is.
     */
    public static function expand(string $name): string
    {
        [$prefix, $local] = self::split($name);

        return $prefix !== null && isset(self::$namespaces[$prefix]) && !str_starts_with($local, '//')
            ? self::$namespaces[$prefix] . $local
            : $name;
    }

    /** @internal keeps names with an unknown prefix as they are, for tools that read shapes without running the program */
    public static function tolerateUnknown(bool $tolerates): void
    {
        self::$toleratesUnknown = $tolerates;
    }

    /** @return array{string, string}|array{null, string} the prefix, if there is one, and the rest */
    private static function split(string $name): array
    {
        $colon = strpos($name, ':');

        return $colon === false ? [null, $name] : [substr($name, 0, $colon), substr($name, $colon + 1)];
    }
}
