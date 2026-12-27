/**
 * The `sync` layer: what the syncs of ontologies and of shape graphs send to stores that give
 * scripted answers, for one store and along the routing.
 */
import type {IDataset} from '../../interfaces/IDataset';
import {setOntologyHierarchy} from '../../ontology/classHierarchy';
import {syncOntologies, type SyncOntologiesOptions} from '../../ontology/syncOntologies';
import {GraphQueryError, type GraphQueryErrorCode} from '../../queries/graphQuery';
import {ClassAxioms} from '../../shapes/ClassAxioms';
import {OntologyGraph, ShapesGraph} from '../../shapes/NamedGraph';
import {OntologySync} from '../../shapes/OntologySync';
import {NodeShape} from '../../shapes/SHACL';
import type {Shape} from '../../shapes/Shape';
import {syncShapeGraphs, type SyncShapeGraphsOptions} from '../../shapes/syncShapeGraphs';
import {graphSyncTargets, syncOntologiesRouted, syncShapeGraphsRouted} from '../../shapes/syncTargets';
import {type GraphTargetOptions, setGraphTargets} from '../../utils/graphTargets';
import {LinkedStorage} from '../../utils/LinkedStorage';
import {type OntologyRegistration, setOntologyRegistration} from '../../utils/Package';
import {sharedState} from '../../utils/sharedState';
import {givenTexts, type KeptError, keptError, MESSAGE} from './errors';
import {withRegistered} from './shapesLayer';

/** An ontology of a package. `files` are the paths as registered, with their text; without data it is `undefined`. */
export interface GivenOntology {
  package: string;
  name: string;
  namespace: string;
  files?: Record<string, string>;
  /** Its files cannot be read. */
  unreadable?: true;
}

/** A record of the graph registry, as a store answers it. */
export interface GraphRecord {
  id: string;
  package?: string;
  contentHash?: string;
  packageHashes?: string[];
  modified?: string;
}

export interface GivenStore {
  /** The records of ontology graphs, and of shape graphs. */
  ontologyGraphs?: GraphRecord[];
  shapeGraphs?: GraphRecord[];
  /** The hash the `default` mode left. */
  defaultGraphOntology?: string;
  /** Shapes in the default graph with a hash. */
  defaultGraphShapes?: {id: string; shapeHash: string}[];
  /** What it infers `rdf:type` from. */
  infers?: 'named-graphs' | 'default-graph' | 'none';
  /** Where its own graphs live. */
  dataRoot?: string;
  /** It has no graph queries: the method is not there, or refuses. */
  graphQueries?: 'missing' | 'refused';
  /** The messages it fails, by their number from 0. */
  fails?: Record<number, {code?: GraphQueryErrorCode; message: string}>;
}

type SyncOptions = SyncOntologiesOptions & Omit<SyncShapeGraphsOptions, 'turtleFor'>;

export interface GraphSyncCaseDefinition {
  id: string;
  title: string;
  sync: 'ontologies' | 'shapes';
  /** Along the routing: `default` first, then the shapes of each store. */
  routed?: {default?: string; pins?: Record<string, (typeof Shape)[]>};
  ontologies?: GivenOntology[];
  /** The fixtures registered after the built-in shapes. */
  registered?: (typeof Shape)[];
  targets?: GraphTargetOptions;
  stores: Record<string, GivenStore>;
  /** One sync for each; one without options when left out. */
  runs?: (SyncOptions & {prune?: boolean})[];
  note?: string;
}

interface SyncMessage {
  store?: string;
  method: string;
  wire: string;
  answer?: unknown;
  fails?: {code?: string; message: string};
}

export interface GraphSyncCaseResult {
  id: string;
  title: string;
  runs: {
    options: object;
    exchanges: SyncMessage[];
    result?: unknown;
    error?: KeptError;
    /** How many warnings core gave. */
    warnings?: number;
  }[];
  [key: string]: unknown;
}

const PROBE = /(linked-inference-probe-|\/inferenceProbe\/)[a-z0-9]{8,}/g;
/** Each probe has a name of its own; the cases show `{token}` for it. */
const withoutToken = (text: string): string => text.replace(PROBE, '$1{token}');

const OWN_WARNINGS = /^\[(syncOntologies|syncShapeGraphs|sync)\]|^\[linked\] (Could not read the ontology data|ontology data of|The ontology data of)/;

/** The class name is part of what core says about a store. */
class Store {
  constructor(
    readonly id: string,
    private readonly given: GivenStore,
    private readonly receive: (message: SyncMessage) => SyncMessage,
  ) {
    if (given.graphQueries === 'missing') Object.defineProperty(this, 'graphQuery', {value: undefined});
  }

  dataRoot(): string | undefined {
    return this.given.dataRoot;
  }

  readonly supports = ['ask', 'groupBy', 'min', 'max', 'shapelessDelete', 'triples', 'triplesPattern', 'triplesTerms'];
  private count = 0;

  private async take(method: string, query: any, answer: (json: any) => unknown): Promise<any> {
    const wire = withoutToken(JSON.stringify(typeof query.toJSON === 'function' ? query.toJSON() : query));
    const message = this.receive({store: this.id, method, wire});
    const failure = this.given.fails?.[this.count++] ?? (method === 'graphQuery' && this.given.graphQueries === 'refused' ? {code: 'unsupported-query-kind' as const, message: 'This store has no graph queries.'} : undefined);
    if (failure) {
      message.fails = failure;
      const error = failure.code ? new GraphQueryError(failure.code, failure.message) : new Error(failure.message);
      // Core puts the stack of a failed read in its own message.
      error.stack = String(error);
      throw error;
    }
    const value = answer(JSON.parse(wire));
    if (value !== undefined) message.answer = value;
    return value;
  }

  readQuery = (query: unknown) =>
    this.take('readQuery', query, ({op, shape, subject, fields, subjects}) => {
      const {ontologyGraphs = [], shapeGraphs = [], defaultGraphOntology, defaultGraphShapes = [], infers = 'named-graphs'} = this.given;
      if (op === 'ask') return /\/named$/.test(subject) ? infers === 'named-graphs' : infers !== 'none';
      const rows = (records: object[]) =>
        records.map((record) => Object.fromEntries(['id', ...fields].filter((name) => name in record).map((name) => [name, (record as never)[name]])));
      if (shape === OntologyGraph.shape.id) return rows(ontologyGraphs);
      if (shape === ShapesGraph.shape.id) return rows(shapeGraphs);
      if (shape === OntologySync.shape.id) {
        return defaultGraphOntology ? [{id: 'https://linked.cm/pkg/core/ontology-sync/default-graph', ontologyHash: defaultGraphOntology}] : [];
      }
      if (shape === NodeShape.shape.id) return defaultGraphShapes.filter(({id}) => !subjects || subjects.includes(id));
      throw new Error(`A sync does not read ${shape}.`);
    });
  graphQuery = (query: unknown) => this.take('graphQuery', query, ({graph}) => ({graph, changed: true}));
  createQuery = (query: unknown) => this.take('createQuery', query, () => undefined);
  updateQuery = (query: unknown) => this.take('updateQuery', query, () => undefined);
  deleteQuery = (query: unknown) => this.take('deleteQuery', query, ({ids}) => ({deleted: ids.map((id: string) => ({id})), count: ids.length}));
}

/** Run `fn` while exactly these ontologies are registered. */
async function withOntologies<T>(ontologies: GivenOntology[], fn: () => Promise<T>): Promise<T> {
  const {ontologyRegistry} = sharedState('@_linked/core', 'Package', (): {ontologyRegistry: Map<string, OntologyRegistration>} => {
    throw new Error('The registry of packages is not there.');
  });
  const before = [...ontologyRegistry];
  ontologyRegistry.clear();
  for (const {package: packageName, name, namespace, files, unreadable} of ontologies) {
    const load = async () => {
      if (unreadable) throw new Error('no such file');
      return Object.values(files);
    };
    setOntologyRegistration({packageName, name, namespace, files: Object.keys(files ?? {}), terms: {}, ...(files && {load})});
  }
  try {
    return await fn();
  } finally {
    ontologyRegistry.clear();
    for (const [key, registration] of before) ontologyRegistry.set(key, registration);
  }
}

function syncOf({sync, routed}: GraphSyncCaseDefinition, store: IDataset): (options: SyncOptions & {prune?: boolean}) => Promise<unknown> {
  if (routed) return sync === 'ontologies' ? syncOntologiesRouted : syncShapeGraphsRouted;
  return sync === 'ontologies' ? (options) => syncOntologies(store, options) : (options) => syncShapeGraphs(store, options);
}

/** The result of a sync, without core's words for what failed. */
const withoutMessages = (result: any): unknown =>
  Array.isArray(result?.failed) ? {...result, failed: result.failed.map((failure: object) => ({...failure, error: MESSAGE}))} : result;

/** Changes the process's router: install the recorder again afterwards. */
export async function runGraphSyncCase(id: string, definition: GraphSyncCaseDefinition): Promise<GraphSyncCaseResult> {
  const {title, sync, routed, ontologies = [], registered = [], targets, stores: given, runs = [{}], note} = definition;
  let exchanges: SyncMessage[] = [];
  let warnings = 0;
  const receive = (message: SyncMessage): SyncMessage => {
    // One store needs no name.
    const kept = {...message, ...(!routed && {store: undefined})};
    exchanges.push(kept);
    return kept;
  };
  const stores = Object.fromEntries(
    Object.entries(given).map(([name, store]) => [name, new Store(name, store, receive) as unknown as IDataset]),
  );
  const {warn} = console;
  console.warn = (text: unknown) => {
    if (OWN_WARNINGS.test(String(text))) warnings++;
  };
  const {DATA_ROOT} = process.env;
  delete process.env.DATA_ROOT;
  LinkedStorage.getShapeToDatasetMap().clear();
  LinkedStorage.setDefaultDataset(undefined);
  try {
    // `ClassAxioms` is how core writes the probe's axiom; it is no shape of a package.
    return await withRegistered([ClassAxioms, ...registered] as unknown as (typeof Shape)[], () =>
      withOntologies(ontologies, async () => {
        setGraphTargets(targets);
        if (routed?.default) LinkedStorage.setDefaultDataset(stores[routed.default]);
        for (const [name, shapes] of Object.entries(routed?.pins ?? {})) LinkedStorage.setDatasetForShapes(stores[name], shapes);
        const run = syncOf(definition, Object.values(stores)[0]);
        const results: GraphSyncCaseResult['runs'] = [];
        for (const options of runs) {
          exchanges = [];
          warnings = 0;
          let outcome: {result?: unknown; error?: KeptError};
          try {
            outcome = {result: withoutMessages(await run(options))};
          } catch (error) {
            outcome = {error: keptError(error, givenTexts(given))};
          }
          results.push({options, exchanges, ...outcome, ...(warnings > 0 && {warnings})});
        }
        return {
          id,
          title,
          sync,
          ...(ontologies.length > 0 && {ontologies}),
          ...(sync === 'shapes' || registered.length > 0 ? {registered: registered.map(({shape}) => shape.label)} : {}),
          ...(targets && {targets}),
          ...(routed && {
            routed: {
              default: routed.default ?? null,
              pins: Object.fromEntries(Object.entries(routed.pins ?? {}).map(([name, shapes]) => [name, shapes.map(({shape}) => shape.label)])),
            },
            ...sent(stores),
          }),
          stores: given,
          runs: results,
          ...(note && {note}),
        };
      }),
    );
  } finally {
    console.warn = warn;
    if (DATA_ROOT !== undefined) process.env.DATA_ROOT = DATA_ROOT;
    setGraphTargets({});
    setOntologyHierarchy([]);
    LinkedStorage.getShapeToDatasetMap().clear();
    LinkedStorage.setDefaultDataset(undefined);
  }
}

/** Where the graphs of each package go, and the graph of the app. */
function sent(stores: Record<string, IDataset>): object {
  const {shapes, ontologies, appShapes, datasets} = graphSyncTargets();
  const names = (list: IDataset[]) => list.map((store) => Object.keys(stores).find((name) => stores[name] === store));
  const byPackage = (map: Map<string, IDataset[]>) => Object.fromEntries([...map].map(([name, list]) => [name, names(list)]));
  return {goesTo: {shapes: byPackage(shapes), ontologies: byPackage(ontologies), appShapes: names(appShapes), stores: names(datasets)}};
}

