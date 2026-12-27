/**
 * How the cases of the `shapes` layer are written and run: what the registry answers, the Turtle of
 * shapes, their sync hash, and the envelopes a sync sends to a dataset that gives scripted answers.
 */
import {createHash} from 'node:crypto';
import type {IDataset} from '../../interfaces/IDataset';
import type {DeleteResponse} from '../../queries/DeleteQuery';
import {readKindOf} from '../../queries/readQuery';
import {List} from '../../shapes/List.class';
import {ComponentsGraph, DraftGraph, NamedGraph, OntologyGraph, ShapesGraph} from '../../shapes/NamedGraph';
import {getPropertyShapes, type NodeShapeData} from '../../shapes/nodeShapeData';
import {OntologySync} from '../../shapes/OntologySync';
import {PathList} from '../../shapes/PathList';
import {PathNode} from '../../shapes/PathNode';
import {PropertyGroup} from '../../shapes/PropertyGroup.class';
import {NodeShape, PropertyShape} from '../../shapes/SHACL';
import {Shape} from '../../shapes/Shape';
import {buildNodeShapeData, SHAPE_HASH_VERSION, shapeSyncHash} from '../../shapes/syncShapes';
import {addNodeShapeToShapeClass, getAllNodeShapes, getAllShapeClasses, registerNodeShape} from '../../utils/ShapeClass';
import {Dog, Employee, Metric, Person, Pet} from '../query-fixtures';
import {unusedDatasetMethods} from '../test-utils';
import {type KeptError, keptError} from './errors';
import {moreShapes} from './moreShapes';
import {Booking, contractShapes, Notice} from './shapes';

type ShapeClass = typeof Shape;

/** The shapes core ships, in the order of `builtInShapeIris()`. */
export const allBuiltInShapes = [
  Shape,
  NodeShape,
  PropertyShape,
  List,
  PathNode,
  PathList,
  PropertyGroup,
  OntologySync,
  NamedGraph,
  OntologyGraph,
  ShapesGraph,
  ComponentsGraph,
  DraftGraph,
] as unknown as ShapeClass[];

/** The fixture `PathNode` of the `dsl` layer is left out: it has the IRI of the built-in one. */
export const layerFixtures = [Person, Employee, Pet, Dog, Metric, ...contractShapes, ...moreShapes].filter(
  (shape) => shape !== (Notice as unknown) && shape !== (Booking as unknown),
) as unknown as ShapeClass[];

/** Register exactly the built-in shapes and `fixtures`, in this order; the answer puts back what was there. */
function replaceRegistered(fixtures: readonly ShapeClass[]): () => void {
  const classes = getAllShapeClasses();
  const shapes = getAllNodeShapes() as Map<string, NodeShapeData>;
  const before = {classes: [...classes], shapes: [...shapes]};
  const register = (entries: readonly ShapeClass[]) => {
    classes.clear();
    shapes.clear();
    for (const cls of entries) addNodeShapeToShapeClass(cls.shape, cls);
  };
  register([...allBuiltInShapes, ...fixtures]);
  return () => {
    register([]);
    for (const [iri, cls] of before.classes) if (cls?.shape?.id === iri) addNodeShapeToShapeClass(cls.shape, cls);
    for (const [, shape] of before.shapes) registerNodeShape(shape);
  };
}

/**
 * Run `fn` while exactly the built-in shapes and `fixtures` are registered, in this order: the
 * process has registered more, in the order its modules happened to load.
 */
export async function withRegistered<T>(fixtures: readonly ShapeClass[], fn: () => T | Promise<T>): Promise<T> {
  const restore = replaceRegistered(fixtures);
  try {
    return await fn();
  } finally {
    restore();
  }
}

/** The same for a call that answers at once. */
export function withRegisteredNow<T>(fixtures: readonly ShapeClass[], fn: () => T): T {
  const restore = replaceRegistered(fixtures);
  try {
    return fn();
  } finally {
    restore();
  }
}

/** One row of the answer to a read; a store that holds no hash gives none. */
export interface Row {
  id: string;
  shapeHash?: string;
}

export interface LayerSetup {
  /** The fixtures registered after the built-in shapes; all of them when left out. */
  registered?: ShapeClass[];
  /** The answers to the reads, in order; an empty list for the rest. */
  answers?: () => (Row[] | null)[];
  /** The exchange (from 0, over the whole run) the dataset fails. */
  fails?: number;
}

type Mode = 'value' | 'turtle' | 'hash' | 'sync' | 'refused';

export interface LayerCase extends LayerSetup {
  mode: Mode;
  id: string;
  title: string;
  run: (ds?: IDataset) => unknown;
  /** The TypeScript, for a case that is not written out in the source. */
  ts?: string;
  note?: string;
}

const define =
  (mode: Mode) =>
  (id: string, title: string, run: LayerCase['run'], setup: LayerSetup & {ts?: string; note?: string} = {}): LayerCase => ({
    mode,
    id,
    title,
    run,
    ...setup,
  });

/** A question to the registry; shapes in the answer are written as their IRIs, properties as their ids. */
export const answers = define('value');
/** Shapes as Turtle; `null` when there is nothing to write. */
export const turtle = define('turtle');
/** The create data (with its shape IRI) whose canonical text and hash are the expected output. */
export const hashes = define('hash') as (
  id: string,
  title: string,
  run: () => {iri: string; data: Record<string, unknown>},
  setup?: LayerSetup & {ts?: string; note?: string},
) => LayerCase;
/** A sync against a dataset that records what it receives. */
export const syncs = define('sync') as (
  id: string,
  title: string,
  run: (ds: IDataset) => (() => Promise<void>) | Promise<Array<() => Promise<void>>>,
  setup?: LayerSetup & {ts?: string; note?: string},
) => LayerCase;
/** A call that must fail before a dataset receives anything. */
export const fails = define('refused');

export interface LayerFeature {
  id: string;
  title: string;
  cases: LayerCase[];
}

export const feature = (id: string, title: string, cases: LayerCase[]): LayerFeature => ({id, title, cases});

/** What the dataset received, and what it did with it. */
export interface Exchange {
  wire: string;
  answer?: Row[] | null;
  fails?: string;
}

export interface LayerResult {
  id: string;
  title: string;
  ts: string;
  result?: unknown;
  turtle?: string | null;
  canonical?: string;
  hash?: string;
  registered?: string[];
  plan?: Exchange[];
  tasks?: {exchanges: Exchange[]; rejects?: true}[];
  error?: KeptError;
  /** Core's message, for `CASES-SHAPES.md` only. */
  reason?: string;
  note?: string;
}

const orderedLabels = new Set(
  [NodeShape, PropertyShape].flatMap((shape) => getPropertyShapes(shape.shape, true)).filter((ps) => ps.list).map((ps) => ps.label),
);

/** The canonical text core hashes, which it does not export; every use checks it against core's hash. */
function canonicalize(value: unknown, ordered = false): string {
  if (value === null || value === undefined) return 'null';
  if (typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'number') return `n:${String(value)}`;
  if (typeof value === 'boolean') return `b:${value}`;
  if (typeof value === 'function') return `c:${JSON.stringify((value as unknown as ShapeClass).shape.id)}`;
  if (value instanceof Date) return `d:${value.toISOString()}`;
  if (Array.isArray(value)) {
    const items = value.map((item) => canonicalize(item));
    return ordered ? `(${items.join(',')})` : `[${items.sort().join(',')}]`;
  }
  const entries = Object.entries(value).filter(([, v]) => v !== undefined);
  entries.sort(([a], [b]) => (a < b ? -1 : 1));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalize(v, orderedLabels.has(k))}`).join(',')}}`;
}

function hashOf({iri, data}: {iri: string; data: Record<string, unknown>}): {canonical: string; hash: string} {
  const canonical = `linked-shape-sync/${SHAPE_HASH_VERSION}\n${canonicalize({iri, data})}`;
  const hash = shapeSyncHash(data, iri);
  if (createHash('sha256').update(canonical, 'utf8').digest('hex') !== hash) {
    throw new Error(`The canonical text of ${iri} is not the one core hashes; update shapesLayer.ts.`);
  }
  return {canonical, hash};
}

export const createDataOf = (shape: ShapeClass) => ({
  iri: shape.shape.id,
  data: buildNodeShapeData(shape.shape, shape.shape.id),
});

/** The row a store that is up to date with this shape answers. */
export const upToDate = (shape: ShapeClass): Row => ({id: shape.shape.id, shapeHash: hashOf(createDataOf(shape)).hash});

/** Shapes and properties by their ids, a missing answer as `null`. */
function plain(value: unknown): unknown {
  if (value === undefined || value === null) return null;
  if (value instanceof Map) return plain([...value.values()]);
  if (Array.isArray(value)) return value.map(plain);
  if (typeof value === 'function') return (value as unknown as ShapeClass).shape.id;
  if (typeof value === 'object' && typeof (value as {id?: unknown}).id === 'string') return (value as {id: string}).id;
  if (typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, plain(v)]));
  return value;
}

const refusal = (error: unknown): Partial<LayerResult> => ({error: keptError(error), reason: (error as Error).message});

const STORE_FAILURE = 'The store is unavailable.';

/** Core puts the stack of a failed read in its own message; without one the message is the same everywhere. */
function storeFailure(): Error {
  const error = new Error(STORE_FAILURE);
  error.stack = String(error);
  return error;
}

/** Plan the sync, then run its tasks one after the other, keeping what each sent. */
async function runSync(definition: LayerCase): Promise<Partial<LayerResult>> {
  const answered = definition.answers?.() ?? [];
  let current: Exchange[] = [];
  let count = 0;
  const receive = (query: {toJSON(): unknown}, answer?: Row[] | null): void => {
    const exchange: Exchange = {wire: JSON.stringify(query.toJSON())};
    current.push(exchange);
    if (count++ === definition.fails) {
      exchange.fails = STORE_FAILURE;
      throw storeFailure();
    }
    if (answer !== undefined) exchange.answer = answer;
  };
  const dataset = {
    ...unusedDatasetMethods,
    readQuery: async (query: never) => {
      if (readKindOf(query) !== 'select') throw new Error('A shape sync reads with selects only.');
      const rows = answered.length > 0 ? answered.shift() : [];
      receive(query, rows);
      return rows;
    },
    createQuery: async (query: never) => receive(query),
    deleteQuery: async (query: never) => {
      receive(query);
      return {deleted: [], count: 0} as DeleteResponse;
    },
  } as unknown as IDataset;

  const plan: Exchange[] = [];
  current = plan;
  let planned: (() => Promise<void>)[];
  try {
    const built = await definition.run(dataset);
    planned = (typeof built === 'function' ? [built] : built) as (() => Promise<void>)[];
  } catch (error) {
    return {plan, ...refusal(error)};
  }
  const tasks: LayerResult['tasks'] = [];
  for (const run of planned) {
    const task: LayerResult['tasks'][number] = {exchanges: []};
    current = task.exchanges;
    tasks.push(task);
    try {
      await run();
    } catch {
      task.rejects = true;
    }
  }
  return {plan, tasks};
}

async function evaluate(definition: LayerCase): Promise<Partial<LayerResult>> {
  switch (definition.mode) {
    case 'sync':
      return runSync(definition);
    case 'value':
      return {result: plain(await definition.run())};
    case 'turtle':
      return {turtle: (definition.run() as string | undefined) ?? null};
    case 'hash':
      return hashOf(definition.run() as {iri: string; data: Record<string, unknown>});
    case 'refused': {
      try {
        await definition.run();
      } catch (error) {
        return refusal(error);
      }
      throw new Error('the case says `fails`, but core did not refuse it');
    }
  }
}

export async function runLayerCase(id: string, definition: LayerCase, source: string): Promise<LayerResult> {
  const {title, note, mode, registered = layerFixtures} = definition;
  const outcome = await withRegistered(registered, () => evaluate(definition));
  // A sync shows it always, since the envelopes follow from it; another case only when it is not the usual set.
  const shown = (mode === 'sync' || definition.registered) && {registered: registered.map((cls) => cls.shape.label)};
  const ts = definition.ts ?? source;
  if (ts === undefined) throw new Error(`The source of the case ${id} was not found.`);
  return {id, title, ts, ...shown, ...outcome, ...(note && {note})};
}
