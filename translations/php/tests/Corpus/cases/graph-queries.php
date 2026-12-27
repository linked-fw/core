<?php

declare(strict_types=1);

use Linked\Graph\ComponentsGraph;
use Linked\Graph\Content;
use Linked\Graph\DraftGraph;
use Linked\Graph\NamedGraph;
use Linked\Graph\OntologyGraph;
use Linked\Graph\ShapesGraph;

use function Linked\Tests\Corpus\entity;

return [
    'create' => fn() => OntologyGraph::create(['id' => 'urn:graph:o', 'package' => '@example/x', 'version' => '1.0.0']),
    'create-bare' => fn() => NamedGraph::create(['id' => 'urn:graph:a']),
    'create-all-fields' => fn() => OntologyGraph::create([
        'id' => 'urn:graph:o',
        'package' => '@example/x',
        'sources' => ['https://example.org/a.ttl'],
        'attributedTo' => entity('p1'),
        'feedsHierarchy' => true,
        'packageHashes' => ['h1', 'h2'],
    ]),
    'create-content' => fn() => DraftGraph::create(['id' => 'urn:graph:d'])->withContent(Content::turtle('<urn:a> <urn:b> "c" .')),
    'create-content-hash' => fn() => ShapesGraph::create(['id' => 'urn:graph:s', 'package' => '@example/x'])
        ->withContent(Content::nTriples("<urn:a> <urn:b> \"c\" .\n"), contentHash: 'abc'),
    'update' => fn() => OntologyGraph::update(['version' => '1.1.0'])->for('urn:graph:o'),
    'update-replace' => fn() => OntologyGraph::update(['version' => '1.1.0'])->for('urn:graph:o')->replaceContent(Content::turtle('')),
    'update-patch' => fn() => OntologyGraph::update(['version' => '1.1.0'])->for('urn:graph:o')->patchContent(
        ['insert' => Content::turtle('<urn:a> <urn:b> 1 .'), 'delete' => Content::turtle('<urn:a> <urn:b> 2 .')],
        contentHash: 'h',
    ),
    'update-unset' => fn() => ComponentsGraph::update(['attributedTo' => null])->for('urn:graph:c'),
    'replace' => fn() => DraftGraph::replaceContent('urn:graph:d', Content::turtle('<urn:a> <urn:b> 1 .')),
    'replace-hash' => fn() => DraftGraph::replaceContent('urn:graph:d', Content::turtle('<urn:a> <urn:b> 1 .'), contentHash: 'h'),
    'patch' => fn() => DraftGraph::patchContent('urn:graph:d', ['insert' => Content::turtle('<urn:a> <urn:b> 1 .')]),
    'drop' => fn() => DraftGraph::delete('urn:graph:d'),
    'own-name' => fn() => OntologyGraph::create(['id' => OntologyGraph::iriFor('@example/Field_Notes'), 'package' => '@example/Field_Notes']),
    'shapes-name' => fn() => ShapesGraph::delete(ShapesGraph::iriFor('acme.inventory')),
    'records' => fn() => NamedGraph::select(fn($g) => [$g->name, $g->contentHash, $g->modified]),
    'exec' => fn() => DraftGraph::delete('urn:graph:d')->exec(...),
    'patch-both' => fn() => DraftGraph::patchContent('urn:graph:d', ['insert' => Content::turtle('<urn:a> <urn:b> 1 .'), 'delete' => Content::turtle('<urn:a> <urn:b> 2 .')]),
    'patch-delete-first' => fn() => DraftGraph::patchContent('urn:graph:d', ['delete' => Content::turtle('<urn:a> <urn:b> 2 .'), 'insert' => Content::turtle('<urn:a> <urn:b> 1 .')]),
    'patch-delete-first-sent' => fn() => DraftGraph::patchContent('urn:graph:d', ['delete' => Content::turtle('<urn:a> <urn:b> 2 .'), 'insert' => Content::turtle('<urn:a> <urn:b> 1 .')])->exec(...),
    'patch-delete' => fn() => DraftGraph::patchContent('urn:graph:d', ['delete' => Content::turtle('<urn:a> <urn:b> 2 .')]),
    'replace-text-first' => fn() => DraftGraph::replaceContent('urn:graph:d', Content::of(['text' => '<urn:a> <urn:b> 1 .', 'mediaType' => 'text/turtle'])),
    'replace-text-first-sent' => fn() => DraftGraph::replaceContent('urn:graph:d', Content::of(['text' => '<urn:a> <urn:b> 1 .', 'mediaType' => 'text/turtle']))->exec(...),
    'patch-text-first' => fn() => DraftGraph::patchContent('urn:graph:d', ['insert' => Content::of(['text' => '<urn:a> <urn:b> 1 .', 'mediaType' => 'text/turtle'])]),
];
