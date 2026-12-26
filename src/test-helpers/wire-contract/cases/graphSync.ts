/** The `sync` layer: ontologies and shapes in graphs of their own. */
import {ontologyGraphHash, sharedOntologyGraphHash} from '../../../ontology/syncOntologies';
import {NodeShape, PropertyShape} from '../../../shapes/SHACL';
import {OntologyGraph, ShapesGraph} from '../../../shapes/NamedGraph';
import type {Shape} from '../../../shapes/Shape';
import {packageShapes, packageShapesTurtle, packagesWithShapes, singleOwnerShapesTurtle} from '../../../shapes/shapesToTurtle';
import {shapeGraphHash, sharedShapeGraphHash} from '../../../shapes/syncShapeGraphs';
import {type DataFeature, dataFeature} from '../define';
import type {GivenOntology, GivenStore, GraphRecord, GraphSyncCaseDefinition} from '../graphSync';
import {ACME_PACKAGE, FIELD_PACKAGE, Part, Route, Section, Topic} from '../shapes';
import {allBuiltInShapes, upToDate, withRegisteredNow} from '../shapesLayer';
import {CORE_DATA} from './turtleReader';

type ShapeClass = typeof Shape;
const classes = (...list: unknown[]) => list as ShapeClass[];

const ttl = (namespace: string, ...pairs: [string, string][]): string =>
  ['@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .', `@prefix : <${namespace}> .`, ...pairs.map(([sub, sup]) => `:${sub} rdfs:subClassOf :${sup} .`), ''].join('\n');

const FIELD_NS = 'https://example.org/field/';
const BIRDS_NS = 'https://example.org/ont/birds/';
const TREES_NS = 'https://example.org/ont/trees/';

const ontology = (packageName: string, name: string, namespace: string, files?: Record<string, string>): GivenOntology =>
  ({package: packageName, name, namespace, ...(files && {files})});
const birds = ontology('@example/birds', 'birds', BIRDS_NS, {'../data/birds.ttl': ttl(BIRDS_NS, ['Finch', 'Bird'], ['Owl', 'Bird'])});
const trees = ontology('@example/trees', 'trees', TREES_NS, {'../data/trees.ttl': ttl(TREES_NS, ['Oak', 'Tree'])});
const fieldOntology = ontology(FIELD_PACKAGE, 'field', FIELD_NS, {'../data/field.ttl': ttl(FIELD_NS, ['SubTopic', 'Topic'])});
const terms = ontology('@example/terms', 'terms', 'https://example.org/ont/terms/');
const unreadable: GivenOntology = {...ontology('@example/lost', 'lost', 'https://example.org/ont/lost/', {'../data/lost.ttl': ''}), unreadable: true};
const wrong = ontology('@example/wrong', 'wrong', 'https://example.org/ont/wrong/', {'../data/wrong.ttl': 'birds'});

const hashOf = (...list: GivenOntology[]): string => ontologyGraphHash(list.flatMap(({files}) => Object.values(files)));
const line = (given: GivenOntology): string => `${given.package} ${hashOf(given)}`;
const recordOf = (given: GivenOntology, contentHash = hashOf(given)): GraphRecord =>
  ({id: OntologyGraph.iriFor(given.package), package: given.package, contentHash});
const SHARED = 'https://example.org/graph/ontology';
const sharedHash = (...list: GivenOntology[]): string => sharedOntologyGraphHash(list.map((given) => ({name: given.package, hash: hashOf(given)})));
const sharedRecord = (...list: GivenOntology[]): GraphRecord => ({id: SHARED, contentHash: sharedHash(...list), packageHashes: list.map(line)});
const OLD = 'old-hash';
const PROBE_GRAPH = 'https://linked.cm/graph/import/linked-inference-probe-';
const PROBE_PACKAGE = '@_linked/inference-probe';

type More = Partial<Omit<GraphSyncCaseDefinition, 'id' | 'title' | 'sync'>>;
const ontologies = (id: string, title: string, given: GivenOntology[], store: GivenStore, more: More = {}): GraphSyncCaseDefinition =>
  ({id, title, sync: 'ontologies', ontologies: given, stores: {main: store}, ...more});
const shared = (id: string, title: string, given: GivenOntology[], store: GivenStore, more: More = {}): GraphSyncCaseDefinition =>
  ontologies(id, title, given, store, {targets: {ontologyGraph: SHARED}, ...more});

const one = classes(Topic);
const two = classes(Topic, Part);
const owning = classes(Section, Topic);
const builtInRows = allBuiltInShapes.map(upToDate) as {id: string; shapeHash: string}[];
const APP = {graph: 'https://data.example.org/graph/shapes', package: 'my-app'};
const fieldText = (registered: ShapeClass[]): string => withRegisteredNow(registered, () => packageShapesTurtle(FIELD_PACKAGE));
const acmeText = (registered: ShapeClass[]): string => withRegisteredNow(registered, () => packageShapesTurtle(ACME_PACKAGE));
const shapesRecord = (name: string, contentHash: string): GraphRecord => ({id: ShapesGraph.iriFor(name), package: name, contentHash});
const fieldRecord = (registered: ShapeClass[]): GraphRecord => shapesRecord(FIELD_PACKAGE, shapeGraphHash(fieldText(registered)));
const FIELD_ONLY = {packages: [FIELD_PACKAGE]};
const shapes = (id: string, title: string, registered: ShapeClass[], store: GivenStore, more: More = {}): GraphSyncCaseDefinition =>
  ({id, title, sync: 'shapes', registered, stores: {main: store}, runs: [FIELD_ONLY], ...more});
const appHash = (registered: ShapeClass[]): string =>
  withRegisteredNow(registered, () => shapeGraphHash(singleOwnerShapesTurtle(packagesWithShapes().flatMap((name) => packageShapes(name)))));
const SHARED_SHAPES = 'https://example.org/graph/shapes';
const sharedShapes = {targets: {shapeGraph: SHARED_SHAPES}, runs: [{packages: [FIELD_PACKAGE, ACME_PACKAGE]}]};
const sharedShapesHash = (registered: ShapeClass[]): string => {
  return sharedShapeGraphHash(
    [{name: FIELD_PACKAGE, hash: shapeGraphHash(fieldText(registered))}, {name: ACME_PACKAGE, hash: shapeGraphHash(acmeText(registered))}],
    appHash(registered),
  );
};

const routed = (id: string, title: string, sync: 'ontologies' | 'shapes', pins: Record<string, ShapeClass[]>, more: More): GraphSyncCaseDefinition =>
  ({id, title, sync, routed: {default: 'a', pins}, stores: {a: {}, b: {}}, ...more});

export const graphSyncFeatures = (): DataFeature<GraphSyncCaseDefinition>[] => [
  dataFeature('ontology-sync.package', 'Ontologies, each package in a graph of its own', [
    ontologies('new', 'a new package: the store is tried first, then the graph is made', [birds], {}),
    ontologies('several', 'several packages, by name', [trees, birds], {}),
    ontologies('unchanged', 'the same hash: nothing is written, and the store is not tried', [birds], {ontologyGraphs: [recordOf(birds)]}),
    ontologies('changed', 'another hash: the whole graph is replaced', [birds, trees], {ontologyGraphs: [recordOf(birds, OLD), recordOf(trees)]}),
    ontologies('force', 'written though unchanged', [birds], {ontologyGraphs: [recordOf(birds)]}, {runs: [{force: true}]}),
    ontologies('record-without-hash', 'a record without a hash', [birds], {ontologyGraphs: [{id: OntologyGraph.iriFor(birds.package), package: birds.package}]}),
    ontologies('two-ontologies', 'two ontologies of one package, and two files: one graph', [
      birds, ontology(birds.package, 'nests', `${BIRDS_NS}nests/`, {'../data/nests.ttl': ttl(`${BIRDS_NS}nests/`, ['Burrow', 'Nest']), './more.ttl': ttl(BIRDS_NS, ['Tit', 'Bird'])}),
    ], {}),
    ontologies('without-data', 'an ontology without data files has no graph', [terms, birds], {ontologyGraphs: [recordOf(birds)]}),
    ontologies('nothing', 'nothing registered', [], {}),
    ontologies('packages', 'only the packages asked for', [birds, trees], {}, {runs: [{packages: [trees.package]}]}),
    ontologies('packages-unknown', 'a package nobody registered', [birds], {}, {runs: [{packages: ['@example/none']}]}),
    ontologies('tried-once', 'a store is tried once', [birds], {}, {runs: [{}, {}]}),
    ontologies('core', "core's own ontology", [ontology('@_linked/core', 'linked-core', 'https://linked.cm/ont/core/', {'../data/core.ttl': CORE_DATA})], {}),
  ]),
  dataFeature('ontology-sync.orphans', 'Graphs of packages that are gone', [
    ontologies('kept', 'they stay', [birds], {ontologyGraphs: [recordOf(birds), recordOf(trees)]}),
    ontologies('all', '`all` drops them, by the IRI of the graph', [birds], {ontologyGraphs: [recordOf(trees), recordOf(birds), {id: 'https://example.org/graph/a', package: '@example/old', contentHash: OLD}]}, {runs: [{orphanScope: 'all'}]}),
    ontologies('without-package', 'a graph without a package, and a shared one, stay', [birds], {ontologyGraphs: [recordOf(birds), {id: 'urn:graph:o', contentHash: OLD}, {...sharedRecord(trees), package: '@example/old'}]}, {runs: [{orphanScope: 'all'}]}),
    ontologies('unreadable', 'a registered package that cannot be read is not gone', [birds, unreadable], {ontologyGraphs: [recordOf(birds), {id: OntologyGraph.iriFor(unreadable.package), package: unreadable.package, contentHash: OLD}]}, {runs: [{orphanScope: 'all'}]}),
    ontologies('with-packages', 'with `packages` nothing is dropped', [birds], {ontologyGraphs: [recordOf(birds), recordOf(trees)]}, {runs: [{orphanScope: 'all', packages: [birds.package]}]}),
  ]),
  dataFeature('ontology-sync.shared', 'One shared graph', [
    shared('new', 'a new graph with every package', [trees, birds], {}),
    shared('unchanged', 'nothing changed', [birds, trees], {ontologyGraphs: [sharedRecord(birds, trees)]}),
    shared('changed', 'one package changed: all is written', [birds, trees], {ontologyGraphs: [{...sharedRecord(birds, trees), contentHash: OLD}]}),
    shared('gone', 'a package that is gone leaves the graph', [birds], {ontologyGraphs: [sharedRecord(birds, trees)]}),
    shared('packages', '`packages` limits only what is reported', [birds, trees], {}, {runs: [{packages: [birds.package]}]}),
    shared('unreadable', 'one package cannot be read: nothing is written', [birds, unreadable], {ontologyGraphs: [sharedRecord(birds)]}),
  ]),
  dataFeature('ontology-sync.default', 'The default graph', [
    ontologies('refused', 'a store that cannot replace terms there is refused', [birds], {}, {
      targets: {ontologyGraph: 'default'},
      note: 'No envelope says "replace these terms", so no store that is reached over HTTP can do it. A library refuses this mode.',
    }),
  ]),
  dataFeature('ontology-sync.other-modes', 'What another mode left is reported, never moved', [
    ontologies('package', 'a shared graph and the default graph, found by `package`', [birds], {ontologyGraphs: [recordOf(birds), sharedRecord(birds)], defaultGraphOntology: OLD}),
    shared('shared', 'graphs of packages, another shared graph and the default graph, found by a shared one', [birds], {
      ontologyGraphs: [sharedRecord(birds), recordOf(birds), {...sharedRecord(birds), id: 'urn:graph:other'}], defaultGraphOntology: OLD,
    }),
  ]),
  dataFeature('ontology-sync.probe', 'What a store infers from', [
    ontologies('default-graph', 'only from the default graph: written all the same, with a warning', [birds], {infers: 'default-graph'}),
    ontologies('none', 'from nothing', [birds], {infers: 'none'}),
    ontologies('data-root', 'the graphs of the trial are named after the data root of the store', [birds], {dataRoot: 'https://data.example.org/'}),
    ontologies('left-behind', 'a trial that was left behind is removed first', [birds], {
      ontologyGraphs: [
        {id: `${PROBE_GRAPH}old1`, package: PROBE_PACKAGE, modified: '2020-01-01T00:00:00.000Z'},
        {id: `${PROBE_GRAPH}new1`, package: PROBE_PACKAGE, modified: '2999-01-01T00:00:00.000Z'},
        {id: `${PROBE_GRAPH}own1`, package: '@example/own', modified: '2020-01-01T00:00:00.000Z'},
      ],
    }, {note: 'Only one older than five minutes is removed.'}),
    ontologies('fails', 'the trial fails: written all the same, with a warning', [birds], {fails: {3: {message: 'out of order'}}}),
  ]),
  dataFeature('ontology-sync.failures', 'What goes wrong', [
    ontologies('no-method', 'a store without graph queries is refused before it is asked anything', [birds], {graphQueries: 'missing'}),
    ontologies('refused', 'a store that refuses graph queries', [birds], {graphQueries: 'refused'}),
    shared('refused-shared', 'also for a shared graph', [birds], {graphQueries: 'refused'}),
    ontologies('unreadable', 'files that cannot be read: the package is skipped', [unreadable, birds], {ontologyGraphs: [recordOf(birds)]}),
    ontologies('no-turtle', 'files that are no Turtle: the same', [wrong, birds], {ontologyGraphs: [recordOf(birds)]}),
    ontologies('read-fails', 'the store cannot be read', [birds], {fails: {0: {message: 'out of order'}}}),
    ontologies('write-fails', 'a write fails: the sync ends there', [birds, trees], {ontologyGraphs: [recordOf(birds, OLD), recordOf(trees, OLD)], fails: {8: {message: 'out of order'}}}),
    ontologies('exists', 'the graph was made meanwhile: it is replaced', [birds], {fails: {8: {code: 'graph-exists', message: 'The graph exists.'}}}),
    ontologies('exists-unregistered', 'the graph is there without a record: dropped and made', [birds], {
      fails: {8: {code: 'graph-exists', message: 'The graph exists.'}, 9: {code: 'graph-not-registered', message: 'The graph has no record.'}},
    }),
  ]),
  dataFeature('shape-graphs.package', 'Shapes, each package in a graph of its own', [
    shapes('new', 'a new package', one, {}),
    shapes('unchanged', 'the same hash: nothing is written', one, {shapeGraphs: [fieldRecord(one)]}),
    shapes('changed', 'another hash: the whole graph is replaced', one, {shapeGraphs: [shapesRecord(FIELD_PACKAGE, OLD)]}),
    shapes('force', 'written though unchanged', one, {shapeGraphs: [fieldRecord(one)]}, {runs: [{...FIELD_ONLY, force: true}]}),
    shapes('every-package', "every package, core's own shapes too", two, {}, {runs: [{}]}),
    shapes('order', 'packages go by name and their shapes by IRI, however they were registered', classes(Part, Topic, Section), {}, {runs: [{}]}),
    shapes('left-in-default', 'shapes an earlier sync left in the default graph are removed', one, {shapeGraphs: [fieldRecord(one)], defaultGraphShapes: [{id: (Topic as unknown as ShapeClass).shape.id, shapeHash: OLD}]}),
    shapes('orphans', '`all` drops the graphs of packages that are gone', one, {
      shapeGraphs: [fieldRecord(one), shapesRecord('@example/old', OLD), {id: 'https://data.example.org/graph/shapes', package: '@example/older', contentHash: OLD}],
    }, {runs: [{orphanScope: 'all'}], note: 'The second one is no graph of a package but of an app, and stays. Without `packages` every package is synced.'}),
  ]),
  dataFeature('shape-graphs.app', 'The graph of the app, with the shapes made for `contains`', [
    shapes('new', 'a new graph', owning, {}, {runs: [{...FIELD_ONLY, appShapes: APP}]}),
    shapes('without-package', 'without the package of the app', owning, {shapeGraphs: [fieldRecord(owning)]}, {runs: [{...FIELD_ONLY, appShapes: {graph: APP.graph}}]}),
    shapes('core-only', 'also when only core declares such shapes', one, {shapeGraphs: [fieldRecord(one)]}, {runs: [{...FIELD_ONLY, appShapes: APP}]}),
    shapes('changed', 'other shapes than before', one, {shapeGraphs: [fieldRecord(one), {id: APP.graph, package: APP.package, contentHash: OLD}]}, {runs: [{...FIELD_ONLY, appShapes: APP}]}),
    shapes('unchanged', 'the same shapes', one, {shapeGraphs: [fieldRecord(one), {id: APP.graph, package: APP.package, contentHash: appHash(one)}]}, {runs: [{...FIELD_ONLY, appShapes: APP}]}),
  ]),
  dataFeature('shape-graphs.shared', 'One shared graph', [
    shapes('new', 'a new graph', classes(Section, Topic, Part), {}, sharedShapes),
    shapes('unchanged', 'nothing changed', two, {shapeGraphs: [{id: SHARED_SHAPES, contentHash: sharedShapesHash(two), packageHashes: []}]}, sharedShapes),
    shapes('changed', 'one package changed: all is written', two, {shapeGraphs: [{id: SHARED_SHAPES, contentHash: OLD, packageHashes: [`${FIELD_PACKAGE} a`, '@example/old b']}]}, sharedShapes),
    shapes('exists', 'the graph is there without a record: dropped and made', two, {
      fails: {2: {code: 'graph-exists', message: 'The graph exists.'}, 3: {code: 'graph-not-registered', message: 'The graph has no record.'}},
    }, sharedShapes),
  ]),
  dataFeature('shape-graphs.default', 'The default graph: the shape sync of the layer `shapes`', [
    shapes('mode', 'because the app says so', [], {}, {targets: {shapeGraph: 'default'}, runs: [{}]}),
    shapes('no-method', 'because the store has no graph queries', [], {graphQueries: 'missing', defaultGraphShapes: builtInRows}, {runs: [{}]}),
    shapes('refused', 'because the store refuses the first one', [], {graphQueries: 'refused', defaultGraphShapes: builtInRows}, {runs: [{}]}),
  ]),
  dataFeature('shape-graphs.failures', 'What goes wrong', [
    shapes('read-fails', 'the store cannot be read', one, {fails: {0: {message: 'out of order'}}}),
    shapes('write-fails', 'a write fails: the sync ends there', one, {fails: {1: {message: 'out of order'}}}),
    shapes('exists', 'a graph that is there without a record is an error here', one, {fails: {1: {code: 'graph-exists', message: 'The graph exists.'}}}),
  ]),
  dataFeature('routed-sync.ontologies', 'Ontologies along the routing', [
    routed('one-store', 'one store gets all', 'ontologies', {}, {ontologies: [birds]}),
    routed('by-target-class', 'an ontology goes where a shape for one of its classes goes, and to the store of core', 'ontologies', {b: one}, {ontologies: [fieldOntology, birds], registered: one}),
    routed('no-default', 'without a default store nothing goes anywhere', 'ontologies', {b: one}, {ontologies: [fieldOntology], registered: one, routed: {pins: {b: one}}}),
    routed('one-fails', 'a store that fails does not stop the others', 'ontologies', {b: one}, {ontologies: [fieldOntology], registered: one, stores: {a: {fails: {0: {message: 'out of order'}}}, b: {}}}),
    routed('default-too', 'every ontology goes to the default store too, whatever is routed elsewhere', 'ontologies', {b: [...one, ...classes(OntologyGraph)]}, {
      ontologies: [fieldOntology], registered: one, stores: {a: {ontologyGraphs: [recordOf(fieldOntology)]}, b: {ontologyGraphs: [recordOf(fieldOntology)]}},
      note: 'It goes where the shapes for its terms go (those with the target class `rdfs:Class` and the like). Core has none, and then that is the default store.',
    }),
    routed('leftover', 'in another store it stays, and is reported', 'ontologies', {b: one}, {
      ontologies: [birds], registered: one, stores: {a: {ontologyGraphs: [recordOf(birds)]}, b: {ontologyGraphs: [recordOf(birds)]}},
    }),
    routed('no-prune', 'unless `prune` is off', 'ontologies', {b: one}, {
      ontologies: [birds], registered: one, stores: {a: {ontologyGraphs: [recordOf(birds)]}, b: {ontologyGraphs: [recordOf(birds)]}}, runs: [{prune: false}],
    }),
    routed('shared', 'a shared graph in each store, with its own packages', 'ontologies', {b: one}, {ontologies: [fieldOntology, birds], registered: one, targets: {ontologyGraph: SHARED}}),
  ]),
  dataFeature('routed-sync.shapes', 'Shapes along the routing', [
    routed('one-store', 'one store gets all', 'shapes', {}, {registered: one, runs: [FIELD_ONLY]}),
    routed('pinned', 'the graph of a package goes where its shapes go, and to the store of `NodeShape`', 'shapes', {b: one}, {registered: two, runs: [{packages: [FIELD_PACKAGE, ACME_PACKAGE]}]}),
    routed('shapes-elsewhere', 'the shapes of shapes in a store of their own', 'shapes', {b: classes(NodeShape, PropertyShape)}, {registered: one, runs: [FIELD_ONLY]}),
    routed('prune-default', 'the graph of a package that no longer goes to the default store is dropped there', 'shapes', {b: classes(Topic, NodeShape, PropertyShape)}, {
      registered: one, runs: [FIELD_ONLY], stores: {a: {shapeGraphs: [fieldRecord(one)]}, b: {shapeGraphs: [fieldRecord(one)]}},
    }),
    routed('leftover', 'in another store it stays, and is reported', 'shapes', {b: classes(Part)}, {
      registered: two, runs: [{packages: [FIELD_PACKAGE]}], stores: {a: {shapeGraphs: [fieldRecord(two)]}, b: {shapeGraphs: [fieldRecord(two)]}},
    }),
    routed('app', 'the graph of the app goes where the owners go', 'shapes', {b: classes(Section)}, {registered: owning, runs: [{...FIELD_ONLY, appShapes: APP}]}),
    routed('unwritable', 'a shape that Turtle cannot express ends the sync of each store that would get it', 'shapes', {b: classes(Part)}, {registered: classes(Route, Part), runs: [{packages: [FIELD_PACKAGE, ACME_PACKAGE]}]}),
    routed('one-fails', 'a store that fails does not stop the others', 'shapes', {b: one}, {registered: one, runs: [FIELD_ONLY], stores: {a: {fails: {0: {message: 'out of order'}}}, b: {}}}),
  ]),
];
