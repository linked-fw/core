import {beforeAll, describe, expect, test} from '@jest/globals';
import {readFileSync} from 'node:fs';
import {ALL_QUERY_FEATURES} from '../queries/queryFeatures';
import {WIRE_VERSION} from '../queries/wireVersion';
import {
  contractFilesOnDisk,
  digestOf,
  generateContract,
  type GeneratedContract,
  generatedFilesOnDisk,
  HAND_WRITTEN,
  readContractFile,
  writeContract,
} from '../test-helpers/wire-contract/generate';
import {allBuiltInShapes} from '../test-helpers/wire-contract/shapesLayer';
import {builtInShapeIris} from '../utils/ShapeCatalog';
import {schemaErrors} from '../test-helpers/wire-contract/jsonSchema';

/**
 * `translations/contract/` is what the libraries in other languages build against. It is generated
 * from core: this test generates it again and fails when the files on disk differ, so a change of
 * the JSON shows as a change of the contract. `npm run contract:update` writes the files instead.
 */
const UPDATE = process.env.UPDATE_WIRE_CONTRACT === '1';
const STALE = 'translations/contract is out of date: run `npm run contract:update` and commit the result.';

let contract: GeneratedContract;
beforeAll(async () => {
  contract = await generateContract();
  if (UPDATE) writeContract(contract);
});

describe('the wire contract', () => {
  test('is what core writes today', () => {
    const generated = [...contract.files.keys()].filter((path) => !HAND_WRITTEN.includes(path));
    expect(generatedFilesOnDisk().sort()).toEqual(generated.sort());
    const stale = generated.filter((path) => readContractFile(path) !== contract.files.get(path));
    if (stale.length > 0) throw new Error(`${STALE}\nChanged: ${stale.join(', ')}`);
  });

  test('has the version of the wire and the digest of its files', () => {
    const version = JSON.parse(readContractFile('version.json'));
    expect(version.wireVersion).toBe(WIRE_VERSION);
    expect(version.contractVersion).toMatch(new RegExp(`^${WIRE_VERSION.replace('.', '\\.')}\\.\\d+$`));
    // Of the folder itself, as the libraries do: a stray file breaks their locks too.
    expect(version.digest).toBe(digestOf(contractFilesOnDisk()));
  });

  test('has a case, or a reason, for every public member of the DSL', () => {
    const uncovered = contract.coverage.filter(({cases, without}) => !without && cases.length === 0);
    expect(uncovered.map(({surface, member}) => `${surface}: ${member}`)).toEqual([]);
  });

  test('names every case once, and every feature has a case or a shape', () => {
    const ids = [...contract.results, ...contract.shapeResults].map(({id}) => id);
    expect(new Set(ids).size).toBe(ids.length);
    const {features} = JSON.parse(contract.files.get('features.json'));
    const empty = features.filter((f: {cases: string[]; shapes?: string[]}) => f.cases.length === 0 && !f.shapes?.length);
    expect(empty).toEqual([]);
    expect(features.flatMap((f: {cases: string[]}) => f.cases)).toEqual(ids);
  });

  test('refers to shapes and properties that exist', () => {
    const {shapes} = JSON.parse(contract.files.get('shapes.json'));
    const known = new Set(
      shapes.flatMap((shape: any) => [shape.name, ...shape.propertyShapes.map((p: any) => `${shape.name}.${p.label}`)]),
    );
    const {features} = JSON.parse(contract.files.get('features.json'));
    const unknown = features.flatMap((f: {shapes?: string[]}) => f.shapes ?? []).filter((ref: string) => !known.has(ref));
    expect(unknown).toEqual([]);
  });

  test('describes every envelope in its schema', () => {
    const schema = JSON.parse(readContractFile('schema/dsl-json.schema.json'));
    const synced = contract.shapeResults.flatMap(({id, plan = [], tasks = []}) =>
      [...plan, ...tasks.flatMap(({exchanges}) => exchanges)].map(({wire}) => ({id, wire})),
    );
    expect(synced.length).toBeGreaterThan(0);
    const wrong = [...contract.results.filter(({wire}) => wire !== undefined), ...synced]
      .flatMap(({id, wire}) => schemaErrors(schema, JSON.parse(wire)).map((error) => `${id}: ${error}`));
    expect(wrong).toEqual([]);
    const refused = [
      {v: WIRE_VERSION, shape: 'urn:s', where: {name: {'>': 1, '<': 2}}},
      {v: WIRE_VERSION, shape: 'urn:s', filter: {}},
      {v: '0', shape: 'urn:s'},
      {kind: 'triples'},
      {kind: 'triples', predicate: 'urn:p'},
      {kind: 'triples', subject: 'urn:s', predicate: 'urn:p', object: 'urn:o'},
      {kind: 'triples_terms', subject: 'urn:s'},
      {kind: 'triples_terms', predicates: ['urn:p']},
      {kind: 'triples_terms', subject: 'urn:s', predicates: ['urn:p'], objects: ['urn:o']},
      {kind: 'triples_terms', subject: 'urn:s', predicate: 'urn:p', objects: ['urn:o']},
      {v: WIRE_VERSION, op: 'update', shape: 'urn:s', mode: 'for', data: {}},
    ];
    expect(refused.filter((json) => schemaErrors(schema, json).length === 0)).toEqual([]);
  });

  test('registers the built-in shapes core has, in its order', () => {
    expect(allBuiltInShapes.map(({shape}) => shape.id)).toEqual(builtInShapeIris());
  });

  test('hashes every kind of metadata a shape sync writes', () => {
    const source = ['syncShapes', 'singleOwnerConstraint'].map((name) => readFileSync(`src/shapes/${name}.ts`, 'utf8')).join('\n');
    const written = new Set([...source.matchAll(/\bd\.(\w+) = /g)].map(([, key]) => key));
    expect(written.size).toBeGreaterThan(40);
    const canonical = contract.shapeResults.filter(({id}) => id.startsWith('shape-hash.shapes/')).map((c) => c.canonical).join('\n');
    expect([...written].filter((key) => !canonical.includes(`"${key}":`))).toEqual([]);
  });

  test('uses every feature a query can require', () => {
    const wires = contract.results.map(({wire}) => wire ?? '').join('\n');
    const written = ['groupBy', 'min', 'max'];
    const evidence: Record<string, string> = {
      shapelessDelete: '"mode":"shapeless"',
      triplesPattern: '"kind":"triples"',
      ask: '"op":"ask"',
      triples: '"kind":"triples"',
      triplesTerms: '"kind":"triples_terms"',
    };
    for (const feature of ALL_QUERY_FEATURES) {
      expect(wires).toContain(written.includes(feature) ? `"requires":["${feature}"` : (evidence[feature] ?? feature));
    }
  });
});
