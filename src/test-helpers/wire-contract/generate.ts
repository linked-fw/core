/**
 * Generates `translations/contract/`: the corpus of queries and the exact JSON core writes for them.
 * `generateContract()` answers the files in memory; `wire-contract.test.ts` compares them with the
 * files on disk, or writes them when it runs through `npm run contract:update`.
 */
import {createHash} from 'node:crypto';
import {existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {WIRE_VERSION} from '../../queries/wireVersion';
import {getUniquePropertyShapes, type NodeShapeData} from '../../shapes/nodeShapeData';
import {ComponentsGraph, DraftGraph, NamedGraph, OntologyGraph, ShapesGraph} from '../../shapes/NamedGraph';
import {List} from '../../shapes/List.class';
import {toWire} from '../../shapes/nodeShapeWire';
import {getPackageUri, packageNameToSlug} from '../../shapes/SHACL';
import {Shape} from '../../shapes/Shape';
import {Dog, Employee, Metric, PathNode, Person, Pet} from '../query-fixtures';
import {dslCaseFiles} from './cases/index';
import type {FeatureDefinition} from './define';
import {installRecorder, runCase, type CaseResult} from './run';
import {ACME_PACKAGE, CONTRACT_PREFIXES, contractShapes, FIELD_PACKAGE} from './shapes';
import {readClassSources} from './source';
import {coverageMarkdown, type CoverageRow, coverageOf} from './surface';

/** Raise when a released corpus changes while the wire version stays; back to 0 with a new wire version. */
export const CONTRACT_REVISION = 0;

export const CONTRACT_DIR = 'translations/contract';
const SOURCE_DIR = 'src/test-helpers/wire-contract';
const LAYER = 'dsl';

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

/** Core stores `null` for a node kind nobody stated; in the contract the key is absent. */
const withoutNulls = (value: object) => Object.fromEntries(Object.entries(value).filter(([, v]) => v !== null));

function shapesDocument(): unknown {
  const sources = new Map([
    ...readClassSources('src/test-helpers/query-fixtures.ts'),
    ...readClassSources(`${SOURCE_DIR}/shapes.ts`),
  ]);
  const describe = (cls: unknown, builtIn: boolean) => {
    const {shape, name} = cls as {shape: NodeShapeData; name: string};
    const {id, label, propertyShapes, ...options} = toWire(shape);
    return {
      name: label ?? name,
      package: packageOf(shape),
      ...(builtIn && {builtIn: true}),
      id,
      ...options,
      propertyShapes: propertyShapes.map(withoutNulls),
      labels: getUniquePropertyShapes(shape).map((property) => property.label),
      ...(!builtIn && {ts: sources.get(name)}),
    };
  };
  return {
    prefixes: CONTRACT_PREFIXES,
    packages: packages.map(({name, ...rest}) => ({name, slug: packageNameToSlug(name), iri: getPackageUri(name), ...rest})),
    slugs: Object.fromEntries(SLUG_EXAMPLES.map((name) => [name, packageNameToSlug(name)])),
    shapes: [
      ...builtInShapes.map((cls) => describe(cls, true)),
      ...fixtureShapes.map((cls) => describe(cls, false)),
    ],
  };
}

const digestLine = (path: string, content: string): string =>
  `${path}\n${createHash('sha256').update(content).digest('hex')}\n`;

/** Whether a file counts for the digest: everything but `version.json`, Markdown and dotfiles. */
export const isDigested = (path: string): boolean =>
  path !== 'version.json' && !path.endsWith('.md') && !path.split('/').some((part) => part.startsWith('.'));

const byBytes = (a: string, b: string): number => Buffer.compare(Buffer.from(a), Buffer.from(b));

/** SHA-256 over `<path>\n<sha256 of the file>\n` of every digested file, in byte order of the paths. */
export function digestOf(files: ReadonlyMap<string, string>): string {
  const lines = [...files.keys()].filter(isDigested).sort(byBytes).map((path) => digestLine(path, files.get(path)));
  return createHash('sha256').update(lines.join('')).digest('hex');
}

const code = (language: string, text: string): string => `\`\`\`${language}\n${text}\n\`\`\``;

function caseMarkdown(result: CaseResult): string {
  const parts = [`#### \`${result.id}\``, result.title[0].toUpperCase() + result.title.slice(1) + '.', code('ts', result.ts)];
  if (result.wire !== undefined) parts.push(code('json', JSON.stringify(JSON.parse(result.wire), null, 2)));
  if (result.error) parts.push(`Refused (${result.error.when}): ${code('text', result.error.message).replace(/^/, '\n\n')}`);
  if (result.reencoded) parts.push(`Decoded and encoded again, core writes ${'`'}${result.reencoded}${'`'}.`);
  if (result.undecodable) parts.push(`Core cannot decode this itself: ${result.undecodable}`);
  if (result.note) parts.push(result.note);
  return parts.join('\n\n');
}

function casesMarkdown(features: {feature: FeatureDefinition; results: CaseResult[]}[]): string {
  const total = features.reduce((n, {results}) => n + results.length, 0);
  const anchor = (id: string) => id.replace(/\./g, '');
  return [
    '# Cases',
    `Generated from core by \`npm run contract:update\`; do not edit. ${total} cases. The JSON is indented here for reading; the exact bytes are the \`wire\` strings of \`cases/\`.`,
    features.map(({feature, results}) => `- [\`${feature.id}\`](#${anchor(feature.id)}) ${feature.title} (${results.length})`).join('\n'),
    ...features.flatMap(({feature, results}) => [
      `## ${feature.id}`,
      `${feature.title}.`,
      ...(feature.shapes?.length ? [`Shown by \`shapes.json\`: ${feature.shapes.map((ref) => `\`${ref}\``).join(', ')}.`] : []),
      ...results.map(caseMarkdown),
    ]),
  ].join('\n\n') + '\n';
}

export interface GeneratedContract {
  /** Path under `translations/contract/` → content. */
  files: Map<string, string>;
  results: CaseResult[];
  coverage: CoverageRow[];
}

const readContractFile = (path: string): string => readFileSync(join(CONTRACT_DIR, path), 'utf8');

/** The hand-written files that count for the digest. */
export const HAND_WRITTEN = ['schema/dsl-json.schema.json'];

export async function generateContract(): Promise<GeneratedContract> {
  installRecorder();
  const files = new Map<string, string>();
  // Before the cases run: a refused declaration may leave its shape registered.
  files.set('shapes.json', jsonFile(shapesDocument()));

  const generated: {feature: FeatureDefinition; results: CaseResult[]}[] = [];
  for (const {features, sources: readSources} of dslCaseFiles) {
    const sources = readSources();
    for (const feature of features) {
      const results: CaseResult[] = [];
      for (const definition of feature.cases) {
        const id = `${feature.id}/${definition.id}`;
        results.push(await runCase(id, definition, sources.get(id)));
      }
      generated.push({feature, results});
      if (results.length > 0) {
        files.set(
          `cases/${LAYER}/${feature.id}.json`,
          jsonFile({feature: feature.id, title: feature.title, cases: results}),
        );
      }
    }
  }
  files.set(
    'features.json',
    jsonFile({
      features: generated.map(({feature, results}) => ({
        id: feature.id,
        layer: LAYER,
        title: feature.title,
        cases: results.map(({id}) => id),
        ...(feature.shapes && {shapes: feature.shapes}),
      })),
    }),
  );
  for (const path of HAND_WRITTEN) files.set(path, readContractFile(path));

  const results = generated.flatMap((entry) => entry.results);
  const coverage = coverageOf(results);
  files.set('CASES.md', casesMarkdown(generated));
  files.set('COVERAGE.md', coverageMarkdown(coverage));
  files.set(
    'version.json',
    jsonFile({
      wireVersion: WIRE_VERSION,
      contractVersion: `${WIRE_VERSION}.${CONTRACT_REVISION}`,
      digest: digestOf(files),
    }),
  );
  return {files, results, coverage};
}

/** The generated files on disk: what an update writes, and removes when no longer generated. */
export function generatedFilesOnDisk(): string[] {
  const caseDir = `cases/${LAYER}`;
  const cases = existsSync(join(CONTRACT_DIR, caseDir)) ? readdirSync(join(CONTRACT_DIR, caseDir)) : [];
  return [
    ...cases.map((name) => `${caseDir}/${name}`),
    ...['shapes.json', 'features.json', 'version.json', 'CASES.md', 'COVERAGE.md'].filter((path) =>
      existsSync(join(CONTRACT_DIR, path)),
    ),
  ];
}

export function writeContract({files}: GeneratedContract): void {
  for (const path of generatedFilesOnDisk()) if (!files.has(path)) rmSync(join(CONTRACT_DIR, path));
  for (const [path, content] of files) {
    if (HAND_WRITTEN.includes(path)) continue;
    mkdirSync(dirname(join(CONTRACT_DIR, path)), {recursive: true});
    writeFileSync(join(CONTRACT_DIR, path), content);
  }
}

export {readContractFile};
