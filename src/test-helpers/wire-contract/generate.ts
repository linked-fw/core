/**
 * Generates `translations/contract/`: the corpus of queries and the exact JSON core writes for them.
 * `generateContract()` answers the files in memory; `wire-contract.test.ts` compares them with the
 * files on disk, or writes them when it runs through `npm run contract:update`.
 */
import {createHash} from 'node:crypto';
import {existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {dirname, join, relative, sep} from 'node:path';
import {WIRE_VERSION} from '../../queries/wireVersion';
import {getUniquePropertyShapes, type NodeShapeData} from '../../shapes/nodeShapeData';
import {ComponentsGraph, DraftGraph, NamedGraph, OntologyGraph, ShapesGraph} from '../../shapes/NamedGraph';
import {List} from '../../shapes/List.class';
import {toWire} from '../../shapes/nodeShapeWire';
import {getPackageUri, packageNameToSlug} from '../../shapes/SHACL';
import {Shape} from '../../shapes/Shape';
import {addNodeShapeToShapeClass} from '../../utils/ShapeClass';
import {Dog, Employee, Metric, PathNode, Person, Pet} from '../query-fixtures';
import {dslCaseFiles, shapesCaseFiles} from './cases/index';
import {Extended, Sparse, moreShapes, separateShapes} from './moreShapes';
import {catalogFeatures} from './cases/catalogs';
import {configFeatures} from './cases/config';
import {graphSyncFeatures} from './cases/graphSync';
import {ontologyFeatures} from './cases/ontologies';
import {resultFeatures, seedQueries} from './cases/results';
import {routingFeatures} from './cases/routing';
import {storeFeatures} from './cases/store';
import {CORE_DATA, turtleFeatures} from './cases/turtleReader';
import {runCatalogCase} from './catalogs';
import {runConfigCase} from './config';
import {corpusOf, refusalsOf} from './decode';
import type {DataFeature} from './define';
import {extensionDocument} from './extension';
import {runGraphSyncCase} from './graphSync';
import {ontologiesDocument, runOntologyCase} from './ontologies';
import {runResultCase} from './results';
import {runRoutingCase} from './routing';
import {type CaseResult, installRecorder, runCase} from './run';
import {ACME_PACKAGE, CONTRACT_PREFIXES, contractShapes, FIELD_PACKAGE} from './shapes';
import {
  allBuiltInShapes,
  type Exchange,
  layerFixtures,
  type LayerFeature,
  type LayerResult,
  runLayerCase,
} from './shapesLayer';
import {readClassSources} from './source';
import {runStoreCase, type StoreCaseResult, STATED_HEADERS, STORE_SOURCE, STORE_SUPPORTS} from './store';
import {runTurtleCase} from './turtleReader';
import {coverageMarkdown, type CoverageRow, coverageOf} from './surface';

/** Raise when a released corpus changes while the wire version stays; back to 0 with a new wire version. */
export const CONTRACT_REVISION = 0;
export const CONTRACT_VERSION = `${WIRE_VERSION}.${CONTRACT_REVISION}`;

/** Every contract that was on `main`, with its digest, and the one this branch brings. Only ever added to. */
export const RELEASES = 'src/test-helpers/wire-contract/releases.json';
export const readReleases = (): {contractVersion: string; digest: string}[] => JSON.parse(readFileSync(RELEASES, 'utf8'));

export const CONTRACT_DIR = 'translations/contract';
const SOURCE_DIR = 'src/test-helpers/wire-contract';
const LAYERS = ['dsl', 'shapes', 'ontologies', 'results', 'store', 'routing', 'config', 'turtle', 'sync', 'catalogs'] as const;
type Layer = (typeof LAYERS)[number];

/** Shapes every library ships itself, since core does. */
const builtInShapes = [Shape, List, NamedGraph, OntologyGraph, ShapesGraph, ComponentsGraph, DraftGraph];
const fixtureShapes = [Person, Employee, Pet, Dog, Metric, PathNode, ...contractShapes];

const CORE_PACKAGE = '@_linked/core';
const packages = [
  {name: CORE_PACKAGE},
  {name: FIELD_PACKAGE},
  {name: ACME_PACKAGE, baseUri: 'https://acme.example.org/'},
];

/** Package names whose slugs show the rule. */
const SLUG_EXAMPLES = [CORE_PACKAGE, FIELD_PACKAGE, ACME_PACKAGE, 'My App!', '@scope/__a..b__', 'Zoë-app', 'a/b'];

const jsonFile = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

const packageOf = (shape: NodeShapeData): string =>
  packages.find(({name}) => shape.id.startsWith(`${getPackageUri(name).replace(/pkg\/([^/]+)$/, 'shape/$1')}/`))?.name;

/** Core stores `null` for a node kind nobody stated; in the contract the key is absent. A date is tagged as on the wire. */
const metadata = (value: object) =>
  Object.fromEntries(
    Object.entries(value)
      .filter(([key, v]) => key !== 'nodeKind' || v !== null)
      .map(([key, v]) => [key, v instanceof Date ? {'@date': v.toISOString()} : v]),
  );

/** The fixtures belong to all tests of core, so a comment there says nothing of the contract. */
const classSources = () =>
  new Map([
    ...readClassSources('src/test-helpers/query-fixtures.ts', {comments: false}),
    ...[`${SOURCE_DIR}/shapes.ts`, `${SOURCE_DIR}/moreShapes.ts`].flatMap((path) => [...readClassSources(path, {comments: true})]),
  ]);

/** One shape: its metadata, the labels `selectAll` writes, and its declaration unless core ships it. */
function describeShape(cls: unknown, sources?: Map<string, string>): unknown {
  const {shape, name} = cls as {shape: NodeShapeData; name: string};
  const {id, label, propertyShapes, ...options} = toWire(shape);
  return {
    name: label ?? name,
    package: packageOf(shape),
    ...(!sources && {builtIn: true}),
    id,
    ...options,
    propertyShapes: propertyShapes.map(metadata),
    labels: getUniquePropertyShapes(shape).map((property) => property.label),
    ...(sources && {ts: sources.get(name)}),
  };
}

function shapesDocument(): unknown {
  const sources = classSources();
  return {
    prefixes: CONTRACT_PREFIXES,
    packages: packages.map(({name, ...rest}) => ({name, slug: packageNameToSlug(name), iri: getPackageUri(name), ...rest})),
    slugs: Object.fromEntries(SLUG_EXAMPLES.map((name) => [name, packageNameToSlug(name)])),
    shapes: [
      ...builtInShapes.map((cls) => describeShape(cls)),
      ...fixtureShapes.map((cls) => describeShape(cls, sources)),
    ],
  };
}

/** What the `shapes` layer needs beside `shapes.json`. */
function shapesLayerDocument(): unknown {
  const sources = classSources();
  const name = ({shape}: {shape: NodeShapeData}) => shape.label ?? 'Shape';
  const inShapesDocument = new Set<unknown>(builtInShapes);
  return {
    registered: {builtIn: allBuiltInShapes.map(name), fixtures: layerFixtures.map(name)},
    shapes: [
      ...allBuiltInShapes.filter((cls) => !inShapesDocument.has(cls)).map((cls) => describeShape(cls)),
      ...[...moreShapes, ...separateShapes].map((cls) => describeShape(cls, sources)),
    ],
    data: [Extended, Sparse],
  };
}

const digestLine = (path: string, content: string | Buffer): string =>
  `${path}\n${createHash('sha256').update(content).digest('hex')}\n`;

/** Whether a file counts for the digest: everything but `version.json`, Markdown and dotfiles. */
export const isDigested = (path: string): boolean =>
  path !== 'version.json' && !path.endsWith('.md') && !path.split('/').some((part) => part.startsWith('.'));

const byBytes = (a: string, b: string): number => Buffer.compare(Buffer.from(a), Buffer.from(b));

/** SHA-256 over `<path>\n<sha256 of the file>\n` of every digested file, in byte order of the paths. */
export function digestOf(files: ReadonlyMap<string, string | Buffer>): string {
  const lines = [...files.keys()].filter(isDigested).sort(byBytes).map((path) => digestLine(path, files.get(path)));
  return createHash('sha256').update(lines.join('')).digest('hex');
}

const code = (language: string, text: string): string => `\`\`\`${language}\n${text}\n\`\`\``;

function caseMarkdown(result: CaseResult): string {
  const parts = [`#### \`${result.id}\``, result.title[0].toUpperCase() + result.title.slice(1) + '.', code('ts', result.ts)];
  if (result.wire !== undefined) parts.push(code('json', JSON.stringify(JSON.parse(result.wire), null, 2)));
  if (result.error) parts.push(`Refused (${result.error.when}): ${code('text', result.reason).replace(/^/, '\n\n')}`);
  if (result.reencoded) parts.push(`Decoded and encoded again, core writes ${'`'}${result.reencoded}${'`'}.`);
  if (result.undecodable) parts.push(`Core cannot decode this itself: ${result.reason}`);
  if (result.note) parts.push(result.note);
  return parts.join('\n\n');
}

const NOTHING = '`null`: nothing to write.';

function exchangeMarkdown({wire, answer, fails}: Exchange): string {
  const outcome = fails ? `The store fails: ${fails}` : answer === undefined ? '' : `Answer: \`${JSON.stringify(answer)}\``;
  return [code('json', JSON.stringify(JSON.parse(wire), null, 2)), outcome].filter(Boolean).join('\n\n');
}

function layerCaseMarkdown(result: LayerResult): string {
  const parts = [`#### \`${result.id}\``, result.title[0].toUpperCase() + result.title.slice(1) + '.', code('ts', result.ts)];
  if (result.registered?.length === 0) parts.push('Registered: the built-in shapes only.');
  if (result.registered?.length) parts.push(`Registered after the built-in shapes: ${result.registered.map((name) => `\`${name}\``).join(', ')}.`);
  if (result.result !== undefined) parts.push(code('json', JSON.stringify(result.result, null, 2)));
  if (result.turtle !== undefined) parts.push(result.turtle === null ? NOTHING : code('turtle', result.turtle.trimEnd()));
  if (result.hash) parts.push(code('text', result.canonical), `SHA-256: \`${result.hash}\``);
  if (result.plan?.length) parts.push('Planning sends:', ...result.plan.map(exchangeMarkdown));
  result.tasks?.forEach(({exchanges, rejects}, i) => {
    parts.push(`Task ${i + 1} sends${exchanges.length ? ':' : ' nothing.'}`, ...exchanges.map(exchangeMarkdown));
    if (rejects) parts.push(`Task ${i + 1} fails.`);
  });
  if (result.tasks?.length === 0) parts.push('No tasks.');
  if (result.error) parts.push(`Refused:\n\n${code('text', result.reason)}`);
  if (result.note) parts.push(result.note);
  return parts.join('\n\n');
}

interface GeneratedFeature<Result> {
  feature: {id: string; title: string; shapes?: string[]};
  results: Result[];
}

function casesMarkdown<Result>(title: string, features: GeneratedFeature<Result>[], render: (result: Result) => string): string {
  const total = features.reduce((n, {results}) => n + results.length, 0);
  const anchor = (id: string) => id.replace(/\./g, '');
  return [
    title,
    `Generated from core by \`npm run contract:cases\`, and not in git. ${total} cases. The JSON is indented here for reading; the exact bytes are the \`wire\` strings of \`cases/\`.`,
    features.map(({feature, results}) => `- [\`${feature.id}\`](#${anchor(feature.id)}) ${feature.title} (${results.length})`).join('\n'),
    ...features.flatMap(({feature, results}) => [
      `## ${feature.id}`,
      `${feature.title}.`,
      ...(feature.shapes?.length ? [`Shown by \`shapes.json\`: ${feature.shapes.map((ref) => `\`${ref}\``).join(', ')}.`] : []),
      ...results.map(render),
    ]),
  ].join('\n\n') + '\n';
}

/** A case that does not do what its definition says. */
export interface CaseFailure {
  id: string;
  /** Where the case is written. */
  path: string;
  message: string;
}

export interface GeneratedContract {
  /** Path under `translations/contract/` → content, without the hand-written files. */
  files: Map<string, string>;
  /** The cases for reading: `CASES.md`, `CASES-SHAPES.md`. Not in git. */
  readable: () => Map<string, string>;
  /** While there are any, the files are not to be written: those cases are missing. */
  failures: CaseFailure[];
  results: CaseResult[];
  /** The results of the `shapes` layer. */
  shapeResults: LayerResult[];
  /** The results of the `store` layer. */
  storeResults: StoreCaseResult[];
  /** The ids of all cases, layer by layer. */
  ids: string[];
  coverage: CoverageRow[];
}

const readBytes = (path: string): Buffer => readFileSync(join(CONTRACT_DIR, path));
export const readContractFile = (path: string): string => readBytes(path).toString('utf8');

/** The hand-written files that count for the digest. */
const HAND_WRITTEN = ['server/server.mjs'];
const SCHEMA = 'schema/dsl-json.schema.json';

/** The hand-written schema, with the wire version of core in it. */
function schemaDocument(): string {
  const schema = JSON.parse(readContractFile(SCHEMA));
  schema.$id = `https://linked.cm/schema/dsl-json-${WIRE_VERSION}.json`;
  schema.title = `DSL-JSON ${WIRE_VERSION}`;
  schema.$defs.version.const = WIRE_VERSION;
  return jsonFile(schema);
}

/** The version of core the files were last written from; it stays while they do, so that a release of core changes nothing here. */
function coreVersionOf(digest: string): string {
  try {
    const written = JSON.parse(readContractFile('version.json'));
    if (written.digest === digest && written.coreVersion) return written.coreVersion;
  } catch {
    // Not there yet, or in conflict after a merge.
  }
  return JSON.parse(readFileSync('package.json', 'utf8')).version;
}

async function runFeatures<Feature extends {id: string; title: string; cases: {id: string}[]}, Result>(
  failures: CaseFailure[],
  caseFiles: {path: string; features: Feature[]; sources: () => Map<string, string>}[],
  run: (id: string, definition: Feature['cases'][number], source: string) => Promise<Result>,
): Promise<{feature: Feature; results: Result[]}[]> {
  const out: {feature: Feature; results: Result[]}[] = [];
  for (const {path, features, sources: readSources} of caseFiles) {
    const sources = readSources();
    for (const feature of features) {
      const results: Result[] = [];
      for (const definition of feature.cases) {
        const id = `${feature.id}/${definition.id}`;
        try {
          results.push(await run(id, definition, sources.get(id)));
        } catch (error) {
          failures.push({id, path, message: String((error as Error)?.message ?? error)});
        }
      }
      out.push({feature, results});
    }
  }
  return out;
}

/** Features whose cases are data: there is no source text to show. */
const dataFiles = <Case extends {id: string}>(name: string, features: DataFeature<Case>[]) => [
  {path: `${SOURCE_DIR}/cases/${name}`, features, sources: () => new Map<string, string>()},
];

export async function generateContract(): Promise<GeneratedContract> {
  installRecorder();
  // The fixture has the IRI of core's own `PathNode`; whichever module loads last holds it.
  addNodeShapeToShapeClass(PathNode.shape, PathNode);
  const files = new Map<string, string>();
  const failures: CaseFailure[] = [];
  // Before the cases run: a refused declaration may leave its shape registered.
  files.set('shapes.json', jsonFile(shapesDocument()));

  files.set('shapes-layer.json', jsonFile(shapesLayerDocument()));

  const dsl = await runFeatures(failures, dslCaseFiles, runCase);
  const shapes = await runFeatures<LayerFeature, LayerResult>(failures, shapesCaseFiles, runLayerCase);
  const corpus = corpusOf(dsl.flatMap((entry) => entry.results));
  const refusals = refusalsOf(dsl);
  const seed = seedQueries();
  files.set('ontologies.json', jsonFile(ontologiesDocument()));
  files.set('extension.json', jsonFile(extensionDocument()));
  files.set('results-data.json', jsonFile({creates: seed}));
  files.set('data/core.ttl', CORE_DATA);
  files.set('store.json', jsonFile({source: STORE_SOURCE, supports: STORE_SUPPORTS, headers: STATED_HEADERS}));
  const generated: Record<Layer, GeneratedFeature<{id: string}>[]> = {
    dsl,
    shapes,
    ontologies: await runFeatures(failures, dataFiles('ontologies.ts', ontologyFeatures), runOntologyCase),
    results: await runFeatures(failures, dataFiles('results.ts', resultFeatures), (id, definition) => runResultCase(id, definition, corpus, seed)),
    store: await runFeatures(failures, dataFiles('store.ts', storeFeatures), (id, definition) => runStoreCase(id, definition, corpus)),
    routing: await runFeatures(failures, dataFiles('routing.ts', routingFeatures), (id, definition) => runRoutingCase(id, definition, corpus, refusals)),
    config: await runFeatures(failures, dataFiles('config.ts', configFeatures), runConfigCase),
    turtle: await runFeatures(failures, dataFiles('turtleReader.ts', turtleFeatures), runTurtleCase),
    sync: await runFeatures(failures, dataFiles('graphSync.ts', graphSyncFeatures()), runGraphSyncCase),
    catalogs: await runFeatures(failures, dataFiles('catalogs.ts', catalogFeatures), runCatalogCase),
  };
  // The cases of the router, the syncs and the catalogs take the place of the recorder.
  installRecorder();
  for (const layer of LAYERS) {
    const seen = new Set<string>();
    for (const {feature, results} of generated[layer]) {
      const path = caseFilePath(layer, feature.id);
      if (seen.has(path)) throw new Error(`The wire contract has two features named ${feature.id} in the layer ${layer}.`);
      seen.add(path);
      if (results.length === 0) continue;
      files.set(path, jsonFile({feature: feature.id, title: feature.title, cases: results.map(({reason: _, ...result}: {id: string; reason?: string}) => result)}));
    }
  }
  files.set(
    'features.json',
    jsonFile({
      features: LAYERS.flatMap((layer) =>
        generated[layer].map(({feature, results}) => ({
          id: feature.id,
          layer,
          title: feature.title,
          cases: results.map(({id}) => id),
          ...('shapes' in feature && feature.shapes && {shapes: feature.shapes}),
        })),
      ),
    }),
  );

  const results = dsl.flatMap((entry) => entry.results);
  const shapeResults = shapes.flatMap((entry) => entry.results);
  const coverage = coverageOf([...results, ...shapeResults]);
  files.set('COVERAGE.md', coverageMarkdown(coverage));
  files.set(SCHEMA, schemaDocument());
  const digest = digestOf(new Map<string, string | Buffer>([...files, ...HAND_WRITTEN.map((path) => [path, readBytes(path)] as const)]));
  files.set('version.json', jsonFile({wireVersion: WIRE_VERSION, contractVersion: CONTRACT_VERSION, digest, coreVersion: coreVersionOf(digest)}));
  const readable = () =>
    new Map([
      ['CASES.md', casesMarkdown('# Cases', dsl, caseMarkdown)],
      ['CASES-SHAPES.md', casesMarkdown('# Cases of the `shapes` layer', shapes, layerCaseMarkdown)],
    ]);
  const ids = LAYERS.flatMap((layer) => generated[layer].flatMap((entry) => entry.results.map(({id}) => id)));
  const storeResults = generated.store.flatMap((entry) => entry.results) as unknown as StoreCaseResult[];
  return {files, readable, failures, results, shapeResults, storeResults, ids, coverage};
}

/** Every file under `translations/contract/` with its content, as a library hashes them. */
export function contractFilesOnDisk(): Map<string, Buffer> {
  const paths = readdirSync(CONTRACT_DIR, {recursive: true, withFileTypes: true})
    .filter((entry) => entry.isFile())
    .map((entry) => relative(CONTRACT_DIR, join(entry.parentPath, entry.name)).split(sep).join('/'));
  return new Map(paths.map((path) => [path, readBytes(path)]));
}

/** The files on disk that count for the digest and are neither generated nor known: an update leaves them for a person. */
export const unknownFilesOnDisk = ({files}: GeneratedContract): string[] =>
  [...contractFilesOnDisk().keys()].filter((path) => isDigested(path) && !files.has(path) && !HAND_WRITTEN.includes(path));

/** A feature id is the name of a file. */
const FEATURE_ID = /^[a-z0-9]+([.-][a-z0-9]+)*$/;

function caseFilePath(layer: string, id: string): string {
  if (!(LAYERS as readonly string[]).includes(layer)) throw new Error(`The wire contract has no layer ${JSON.stringify(layer)}.`);
  if (!FEATURE_ID.test(id)) throw new Error(`${JSON.stringify(id)} is no feature id.`);
  return `cases/${layer}/${id}.json`;
}

/** The case files of the contract on disk, by its own list of features; a list this generator did not write is refused. */
function listedCaseFiles(): string[] {
  if (!existsSync(join(CONTRACT_DIR, 'features.json'))) return [];
  let features: {id: string; layer: string; cases: string[]}[];
  try {
    ({features} = JSON.parse(readContractFile('features.json')));
  } catch {
    // In conflict after a merge. A case file nobody writes any more is then named by the test.
    return [];
  }
  return features.filter(({cases}) => cases.length > 0).map(({id, layer}) => caseFilePath(layer, id));
}

const write = (files: Map<string, string>): void => {
  for (const [path, content] of files) {
    mkdirSync(dirname(join(CONTRACT_DIR, path)), {recursive: true});
    writeFileSync(join(CONTRACT_DIR, path), content);
  }
};

/** Write the cases for reading. */
export const writeReadable = ({readable}: GeneratedContract): void => write(readable());

/**
 * Write what is generated, remove the case files of features that are gone, and list the version
 * as released when it is new. A listed one is never changed here.
 */
export function writeContract({files}: GeneratedContract): void {
  for (const path of listedCaseFiles()) if (!files.has(path)) rmSync(join(CONTRACT_DIR, path), {force: true});
  write(files);
  const {digest} = JSON.parse(files.get('version.json'));
  const releases = readReleases();
  if (releases.some(({contractVersion}) => contractVersion === CONTRACT_VERSION)) return;
  const lines = [...releases, {contractVersion: CONTRACT_VERSION, digest}].map((release) => `  ${JSON.stringify(release)}`);
  writeFileSync(RELEASES, `[\n${lines.join(',\n')}\n]\n`);
}
