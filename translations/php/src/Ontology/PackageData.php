<?php

declare(strict_types=1);

namespace Linked\Ontology;

use Linked\Exception\LinkedException;
use Linked\Package;
use Linked\Text\Turtle;
use Linked\Warnings;

/**
 * The Turtle files of the ontologies of one package, read.
 *
 * @internal
 */
final readonly class PackageData
{
    /** What a change of the text or the way it is written shows in. */
    public string $hash;

    /** @var list<string> the files as the record of a graph names them */
    public array $sources;

    /** @var list<list<array{string, string, string}>> the triples of each file */
    public array $triples;

    /** @param list<Registration> $registrations those of the package that have data */
    private function __construct(array $registrations)
    {
        $texts = $sources = $triples = [];
        foreach ($registrations as $registration) {
            foreach ($registration->load() as $file => $text) {
                $texts[] = $text;
                $sources[] = preg_replace('~^(?:\.\.?/)+~', '', $file) ?? $file;
                try {
                    $triples[] = Turtle::read($text);
                } catch (\Exception $error) {
                    throw new \RuntimeException(\sprintf('%s of "%s" is no Turtle: %s', $file, $registration->name, $error->getMessage()), previous: $error);
                }
            }
        }
        $this->hash = hash('sha256', "linked-ontology-sync/2\n" . implode("\n", $texts));
        $this->sources = array_values(array_unique($sources));
        $this->triples = $triples;
    }

    /**
     * That of every registered package that has any. One that cannot be read is null, and a warning says why.
     *
     * @return array<string, self|null> sorted by package
     */
    public static function ofAll(): array
    {
        $registrations = [];
        foreach (Package::getRegisteredOntologies() as $registration) {
            if ($registration->files !== []) {
                $registrations[$registration->packageName][] = $registration;
            }
        }
        ksort($registrations, \SORT_STRING);
        if ($registrations !== []) {
            Turtle::requireParser();
        }

        return array_map(static function (array $ofPackage): ?self {
            try {
                return new self($ofPackage);
            } catch (LinkedException|\RuntimeException $error) {
                Warnings::say(\sprintf('The ontologies of %s are not synced, for they cannot be read: %s', $ofPackage[0]->packageName, $error->getMessage()));

                return null;
            }
        }, $registrations);
    }
}
