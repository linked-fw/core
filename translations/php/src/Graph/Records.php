<?php

declare(strict_types=1);

namespace Linked\Graph;

use Linked\Dataset;
use Linked\Exception\GraphQueryException;

/**
 * What a store says of the graphs that a sync writes, and the writing of one.
 *
 * @internal
 *
 * @phpstan-type Record array{package: string|null, contentHash: string|null, packageHashes: list<string>}
 */
final class Records
{
    /**
     * @param class-string<OntologyGraph>|class-string<ShapesGraph> $shape
     *
     * @return array<string, Record> sorted by the names of the graphs
     */
    public static function of(string $shape, ?Dataset $dataset): array
    {
        $records = [];
        foreach ($shape::select(static fn($graph) => [$graph->package, $graph->contentHash, $graph->packageHashes])->exec($dataset) as $row) {
            $records[$row->iri()] = ['package' => $row->package, 'contentHash' => $row->contentHash, 'packageHashes' => $row->packageHashes];
        }
        ksort($records, \SORT_STRING);

        return $records;
    }

    /**
     * Writes a graph whole.
     *
     * @param class-string<OntologyGraph>|class-string<ShapesGraph> $shape
     * @param array<string, string>                                 $fixed  what the record has from the beginning
     * @param array<string, list<string>>                           $record what it has anew each time
     */
    public static function write(string $shape, string $graph, bool $isThere, array $fixed, array $record, Content $content, string $hash, ?Dataset $dataset): void
    {
        $create = static fn() => $shape::create(['id' => $graph, ...$fixed, ...$record])->withContent($content, $hash)->exec($dataset);
        $replace = static fn() => $shape::update($record)->for($graph)->replaceContent($content, $hash)->exec($dataset);
        if ($isThere) {
            $replace();

            return;
        }
        try {
            $create();
        } catch (GraphQueryException $error) {
            $error->errorCode === 'graph-exists' ?: throw $error;
            // Another program made it in the meantime, or it has triples and no record.
            try {
                $replace();
            } catch (GraphQueryException $error) {
                $error->errorCode === 'graph-not-registered' ?: throw $error;
                // As core names what it drops here, for each of the two.
                ($shape === ShapesGraph::class ? $shape : NamedGraph::class)::delete($graph)->exec($dataset);
                $create();
            }
        }
    }

    /**
     * The packages that a graph for all of them had, and that are gone.
     *
     * @param Record|null  $record   what the store said of the graph
     * @param list<string> $packages
     *
     * @return list<string> sorted
     */
    public static function gone(?array $record, array $packages): array
    {
        $before = array_map(static fn(string $line) => explode(' ', $line)[0], $record['packageHashes'] ?? []);
        $gone = array_values(array_diff(array_unique($before), $packages));
        sort($gone, \SORT_STRING);

        return $gone;
    }

    public static function isUnsupported(\Exception $error): bool
    {
        return $error instanceof GraphQueryException && $error->errorCode === 'unsupported-query-kind';
    }
}
