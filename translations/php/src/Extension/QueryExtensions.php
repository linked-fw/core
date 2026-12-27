<?php

declare(strict_types=1);

namespace Linked\Extension;

use Linked\Exception\QueryException;
use Linked\Prefix;
use Linked\QueryFeature;
use Linked\TypedLiteral;

/** The extensions of the query language that this program has. */
final class QueryExtensions
{
    /** @var array<string, QueryExtension> */
    private static array $extensions = [];

    /**
     * Adds an extension, or replaces the one with its name. A package does it in a file that Composer loads (`autoload.files`):
     * shapes that use its classes are read with it.
     */
    public static function register(QueryExtension $extension): void
    {
        $name = $extension->name;
        if (preg_match('/^[a-z][A-Za-z0-9]*$/D', $name) !== 1) {
            throw new QueryException(\sprintf('The name "%s" of a query extension has to be a lower-case letter, then letters and digits.', $name));
        }
        if (QueryFeature::tryFrom($name) !== null) {
            throw new QueryException(\sprintf('A query extension cannot be called "%s": that is a feature of its own.', $name));
        }
        $twice = array_key_first(array_intersect_key($extension->functions, $extension->aggregates));
        if ($twice !== null) {
            throw new QueryException(\sprintf('"%s" is both a function and an aggregate of the query extension "%s".', $twice, $name));
        }
        foreach ($extension->functions + $extension->aggregates as $member => $function) {
            if (preg_match('/^[A-Za-z][A-Za-z0-9]*$/D', (string) $member) !== 1) {
                throw new QueryException(\sprintf('"%s" is no name for a function of the query extension "%s": it is letters and digits, a letter first.', $member, $name));
            }
            foreach ([$function->iri, ...$function->trailing] as $iri) {
                if (!Prefix::isFullIri($iri)) {
                    throw new QueryException(\sprintf('"%s", for "%s.%s", is no full IRI.', $iri, $name, $member));
                }
            }
        }
        foreach ($extension->datatypes as $datatype) {
            $owner = self::owner(static fn(ExtensionDatatype $other) => $other->datatype === $datatype->datatype);
            if ($owner !== null && $owner[0]->name !== $name) {
                throw new QueryException(\sprintf('The datatype <%s> of the query extension "%s" belongs to "%s".', $datatype->datatype, $name, $owner[0]->name));
            }
        }
        self::$extensions[$name] = $extension;
    }

    /** @return array<string, QueryExtension> by name */
    public static function all(): array
    {
        return self::$extensions;
    }

    /** The value of a literal: that of its extension, or a plain one when no extension has the datatype or it cannot read the text. */
    public static function value(string $text, string $datatype): TypedLiteral
    {
        $type = self::datatype($datatype);
        try {
            return $type === null ? new TypedLiteral($text, $datatype) : $type->value::parse($text);
        } catch (\Throwable) {
            return new TypedLiteral($text, $datatype);
        }
    }

    /** @internal */
    public static function datatype(?string $iri): ?ExtensionDatatype
    {
        return $iri === null ? null : self::owner(static fn(ExtensionDatatype $type) => $type->datatype === $iri)[1] ?? null;
    }

    /**
     * The datatype that a class is for.
     *
     * @internal
     */
    public static function datatypeOf(string $class): ?ExtensionDatatype
    {
        return self::owner(static fn(ExtensionDatatype $type) => is_a($class, $type->value, true))[1] ?? null;
    }

    /**
     * Whether a name in a query, like `geo.distance`, is a function or an aggregate that is registered.
     *
     * @internal
     */
    public static function has(string $call): bool
    {
        [$extension, $member] = [...explode('.', $call, 2), ''];

        return isset(self::$extensions[$extension]->functions[$member]) || self::hasAggregate($call);
    }

    /** @internal */
    public static function hasAggregate(string $call): bool
    {
        [$extension, $member] = [...explode('.', $call, 2), ''];

        return isset(self::$extensions[$extension]->aggregates[$member]);
    }

    /**
     * @param \Closure(ExtensionDatatype): bool $is
     *
     * @return array{QueryExtension, ExtensionDatatype}|null
     */
    private static function owner(\Closure $is): ?array
    {
        foreach (self::$extensions as $extension) {
            foreach ($extension->datatypes as $datatype) {
                if ($is($datatype)) {
                    return [$extension, $datatype];
                }
            }
        }

        return null;
    }
}
