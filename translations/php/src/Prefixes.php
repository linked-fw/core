<?php

declare(strict_types=1);

namespace Linked;

use Linked\Exception\QueryException;

/** The prefixes that names like `ex:moa` are written with. */
final class Prefixes
{
    private const IRI_SCHEMES = '/^(?:https?|urn|mailto|did|file|data):/i';

    /** @var array<string, string> */
    private static array $namespaces = [];

    private static bool $toleratesUnknown = false;

    public static function add(string $prefix, string $namespace): void
    {
        self::$namespaces[$prefix] = $namespace;
    }

    /** @param array<string, string> $prefixes namespace IRIs by prefix; added to what is there */
    public static function load(array $prefixes): void
    {
        self::$namespaces = [...self::$namespaces, ...$prefixes];
    }

    /** The IRI of a name: an IRI stays as it is, a prefixed name is expanded. */
    public static function resolve(string $name): string
    {
        if (str_contains($name, '://') || preg_match(self::IRI_SCHEMES, $name) === 1) {
            return $name;
        }
        [$prefix, $local] = self::split($name);
        if ($prefix === null) {
            throw new QueryException(\sprintf('"%s" is no IRI and no prefixed name (`ex:%s`).', $name, $name));
        }

        if (self::$toleratesUnknown && !isset(self::$namespaces[$prefix])) {
            return $name;
        }

        return (self::$namespaces[$prefix] ?? throw new QueryException(\sprintf(
            'Unknown prefix "%s" in "%s". Add it with Prefixes::add(\'%1$s\', \'https://…\'), or write the full IRI.',
            $prefix,
            $name,
        ))) . $local;
    }

    /** The IRI of a prefixed name whose prefix is known; any other string as it is. */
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
