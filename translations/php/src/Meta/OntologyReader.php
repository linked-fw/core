<?php

declare(strict_types=1);

namespace Linked\Meta;

use Linked\Attribute\Ontology;
use Linked\Exception\ShapeException;
use Linked\Ontology\Registration;
use Linked\Ontology\Term;

/**
 * Turns the enum of an ontology and its attribute into a {@see Registration}.
 *
 * @internal
 */
final class OntologyReader
{
    private const NAME = '/^[a-z0-9]+(?:[-_][a-z0-9]+)*$/D';
    private const PREFIX = '/^[A-Za-z](?:[A-Za-z0-9_.-]*[A-Za-z0-9_-])?$/D';

    /** @param class-string $ontology */
    public static function read(string $ontology, string $package): Registration
    {
        $where = \sprintf('registerOntologies() of %s: ', $package);
        if (!is_subclass_of($ontology, Term::class)) {
            throw new ShapeException(\sprintf('%s%s is no ontology: an enum that implements %s.', $where, $ontology, Term::class));
        }
        $enum = new \ReflectionEnum($ontology);
        $given = ($enum->getAttributes(Ontology::class)[0] ?? null)?->newInstance() ?? new Ontology();
        $name = $given->name ?? strtolower($enum->getShortName());
        if (preg_match(self::NAME, $name) !== 1) {
            throw new ShapeException(\sprintf('%s"%s" is no name for an ontology: lower-case letters and digits, in words joined by "-" or "_".', $where, $name));
        }
        $namespace = $enum->hasConstant('NS') ? $enum->getConstant('NS') : null;
        if (!\is_string($namespace) || $namespace === '') {
            throw new ShapeException(\sprintf('%sthe ontology "%s" has no namespace. Give %s the constant NS.', $where, $name, $ontology));
        }
        if ($given->suggestedPrefix !== null && preg_match(self::PREFIX, $given->suggestedPrefix) !== 1) {
            throw new ShapeException(\sprintf('%sthe suggested prefix "%s" of "%s" is no valid prefix.', $where, $given->suggestedPrefix, $name));
        }
        if ($given->data === []) {
            throw new ShapeException(\sprintf('%s`data` of "%s" names no files. Leave it out for an ontology without data.', $where, $name));
        }

        if (array_unique($given->data ?? []) !== ($given->data ?? [])) {
            throw new ShapeException(\sprintf('%s`data` of "%s" names a file twice.', $where, $name));
        }

        return new Registration($package, $name, $namespace, $given->suggestedPrefix, $ontology, $given->data ?? [], \dirname((string) $enum->getFileName()));
    }
}
