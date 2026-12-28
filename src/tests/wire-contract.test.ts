import {beforeAll, describe, expect, test} from '@jest/globals';
import {existsSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {PORTABLE_GRAPH_NAMES} from '../ontologies/graphs';
import {ALL_QUERY_FEATURES} from '../queries/queryFeatures';
import {WIRE_VERSION} from '../queries/wireVersion';
import {
  CONTRACT_DIR,
  CONTRACT_REVISION,
  CONTRACT_VERSION,
  contractFilesOnDisk,
  digestOf,
  generateContract,
  type GeneratedContract,
  readContractFile,
  readReleases,
  RELEASES,
  unknownFilesOnDisk,
  writeContract,
  writeReadable,
} from '../test-helpers/wire-contract/generate';
import {allBuiltInShapes} from '../test-helpers/wire-contract/shapesLayer';
import {builtInShapeIris} from '../utils/ShapeCatalog';
import {readObjectKeys} from '../test-helpers/wire-contract/source';
import {schemaErrors} from '../test-helpers/wire-contract/jsonSchema';
import {numbered} from '../test-helpers/wire-contract/turtleReader';

/**
 * `translations/contract/` is what the libraries in other languages build against. It is generated
 * from core: this test generates it again and fails when the files on disk differ, so a change of
 * the JSON shows as a change of the contract. `npm run contract:update` writes the files instead.
 * AGENTS.md, "The wire contract", says what to do when it fails.
 */
const UPDATE = process.env.UPDATE_WIRE_CONTRACT === '1';
const CHANGE = 'If it is, change the contract as AGENTS.md says ("The wire contract"); if not, fix core.';

/** The ids of the cases of one file that differ, or are only on one side. */
function changedCases(path: string, before: string | undefined, now: string): string[] {
  const casesOf = (content: string | undefined) =>
    new Map<string, string>(content === undefined ? [] : JSON.parse(content).cases.map((one: {id: string}) => [one.id, JSON.stringify(one)]));
  if (!path.startsWith('cases/')) return [];
  try {
    const [old, current] = [casesOf(before), casesOf(now)];
    return [...new Set([...old.keys(), ...current.keys()])].filter((id) => old.get(id) !== current.get(id));
  } catch {
    // In conflict after a merge.
    return [];
  }
}

const fail = (...lines: string[]): never => {
  throw new Error(lines.join('\n'));
};

let contract: GeneratedContract;
beforeAll(async () => {
  contract = await generateContract();
  if (UPDATE && contract.failures.length === 0) writeContract(contract);
  // Every case at once can take longer than the default on a busy machine.
}, 60_000);

describe('the wire contract', () => {
  test('has cases that do what they say', () => {
    if (contract.failures.length === 0) return;
    fail(
      `${contract.failures.length} case(s) of the wire contract no longer do what they say${UPDATE ? ', so no file was written' : ''}:`,
      ...contract.failures.map(({id, path, message}) => `  ${id} (${path}): ${message}`),
      `Is this change of core intended? ${CHANGE}`,
      'There, the case itself changes first: `refused` for what core refuses, `wire` for what it writes.',
      'A case about another one ("has no query …") follows from the first failure.',
    );
  });

  test('is what core writes today', () => {
    const stale = [...contract.files].flatMap(([path, content]) => {
      const current = existsSync(join(CONTRACT_DIR, path)) ? readContractFile(path) : undefined;
      return current === content ? [] : [path];
    });
    if (stale.length > 0) {
      const cases = stale.flatMap((path) =>
        changedCases(path, existsSync(join(CONTRACT_DIR, path)) ? readContractFile(path) : undefined, contract.files.get(path)),
      );
      fail(
        'Core no longer writes what translations/contract says, which libraries in other languages build on.',
        `Changed: ${stale.join(', ')}`,
        ...(cases.length > 0 ? [`Cases: ${cases.slice(0, 20).join(', ')}${cases.length > 20 ? ` and ${cases.length - 20} more` : ''}`] : []),
        `Is every one of these changes intended? ${CHANGE}`,
      );
    }
    const unknown = unknownFilesOnDisk(contract);
    if (unknown.length > 0) throw new Error(`Not files of the contract, yet they change its digest; remove or rename them: ${unknown.join(', ')}`);
  });

  test('has the version of the wire and the digest of its files', () => {
    const version = JSON.parse(readContractFile('version.json'));
    expect(version.wireVersion).toBe(WIRE_VERSION);
    expect(version.contractVersion).toMatch(new RegExp(`^${WIRE_VERSION.replace('.', '\\.')}\\.\\d+$`));
    // Of the folder itself, as the libraries do: a stray file breaks their locks too.
    expect(version.digest).toBe(digestOf(contractFilesOnDisk()));
  });

  test('keeps every released version as it was', () => {
    const {digest} = JSON.parse(readContractFile('version.json'));
    const releases = readReleases();
    const versions = releases.map(({contractVersion}) => contractVersion);
    expect(new Set(versions).size).toBe(versions.length);
    const listed = releases.find(({contractVersion}) => contractVersion === CONTRACT_VERSION);
    if (!listed) fail(`${RELEASES} does not list ${CONTRACT_VERSION}. \`npm run contract:update\` adds it.`);
    if (listed.digest !== digest) {
      fail(
        `The contract changed, but it is still called ${CONTRACT_VERSION}, which ${RELEASES} lists with another digest.`,
        `Is ${CONTRACT_VERSION} on main? Then libraries may have pinned it: set CONTRACT_REVISION in src/test-helpers/wire-contract/generate.ts to ${CONTRACT_REVISION + 1}, and leave its line as it is.`,
        'Is it new on this branch? Then remove its line.',
        'Then run `npm run contract:update`, which adds the line of the version you have.',
      );
    }
  });

  test('has the cases for reading, when asked', () => {
    if (process.env.WRITE_CONTRACT_CASES === '1') writeReadable(contract);
    expect([...contract.readable().keys()]).toEqual(['CASES.md', 'CASES-SHAPES.md']);
  });

  test('names only cases that exist in its texts', () => {
    const features = new Set(JSON.parse(contract.files.get('features.json')).features.map(({id}: {id: string}) => id));
    const wrong = ['SPEC.md', 'README.md', 'UPGRADE-1.11.md'].flatMap((path) =>
      readContractFile(path).split('\n').flatMap((line, i) => {
        // `/other` after `feature/case` is a case of the same feature.
        let feature: string | undefined;
        return [...line.matchAll(/`([\w.-]*)(\/[\w*-]+)?`/g)].flatMap(([text, name, id]) => {
          if (name && !features.has(name)) return [];
          feature = name || feature;
          if (!id || !feature) return [];
          const wanted = new RegExp(`^${`${feature}${id}`.replaceAll('.', '\\.').replaceAll('*', '.*')}$`);
          return contract.ids.some((one) => wanted.test(one)) ? [] : [`${path}:${i + 1} ${text}`];
        });
      }),
    );
    if (wrong.length > 0) fail('These cases do not exist (any more); correct the text:', ...wrong.map((one) => `  ${one}`));
  });

  test('has a case, or a reason, for every public member of the DSL', () => {
    const uncovered = contract.coverage.filter(({cases, without}) => !without && cases.length === 0);
    if (uncovered.length > 0) {
      fail(
        'No case of the wire contract uses these members of the DSL, so the other languages do not learn of them:',
        ...uncovered.map(({surface, member}) => `  ${surface}: ${member}`),
        'Add a case for each in src/test-helpers/wire-contract/cases/, or the reason why it needs none in surface.ts beside it. See AGENTS.md, "The wire contract".',
      );
    }
  });

  test('names every case once, and every feature has a case or a shape', () => {
    const {ids} = contract;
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

  test('gives every vocabulary the namespace of its terms', () => {
    const {vocabularies} = JSON.parse(contract.files.get('ontologies.json'));
    expect(vocabularies.length).toBeGreaterThan(7);
    const wrong = vocabularies.flatMap(({name, namespace, terms}: {name: string; namespace: string; terms: {iri: string}[]}) =>
      terms.filter(({iri}) => !/[/#]$/.test(namespace) || !iri.startsWith(namespace) || !/^[^/#]+$/.test(iri.slice(namespace.length))).map(({iri}) => `${name}: ${iri}`));
    expect(wrong).toEqual([]);
  });

  test('describes every envelope in its schema', () => {
    const schema = JSON.parse(readContractFile('schema/dsl-json.schema.json'));
    const synced = contract.shapeResults.flatMap(({id, plan = [], tasks = []}) =>
      [...plan, ...tasks.flatMap(({exchanges}) => exchanges)].map(({wire}) => ({id, wire})),
    );
    expect(synced.length).toBeGreaterThan(0);
    // Envelopes a reader must refuse, or that another version wrote; the schema refuses them all.
    const CONTRADICTIONS = ['catalogs.decode/contradictions', 'catalogs.decode/null-members', 'catalogs.decode/write-subjects', 'catalogs.decode/unknown-members', 'catalogs.decode/unknown-op', 'catalogs.decode/context-path-malformed', 'catalogs.decode/node-path-malformed', 'catalogs.decode/target-path', 'catalogs.decode/empty-id', 'catalogs.decode/count-argument', 'catalogs.decode/typed-literal-malformed', 'catalogs.decode/version', 'catalogs.decode/other-major'];
    const contradictions: string[] = [];
    // What the other layers send, wherever it stands in a case. A `{token}` stands for letters and digits.
    const sent = [...contract.files].filter(([path]) => /^cases\/(routing|sync|catalogs)\//.test(path)).flatMap(([path, content]) => {
      const wires: {id: string; wire: string}[] = [];
      JSON.parse(content, (key, value) => {
        if (CONTRADICTIONS.includes(value?.id)) contradictions.push(...value.steps.map(({wire}: {wire: string}) => wire));
        if (key === 'wire') wires.push({id: path, wire: value.replaceAll('{token}', 'abc')});
        return value;
      });
      return wires;
    });
    // What decoding and encoding again gives, and what the store of a data server sends.
    const again = contract.results.flatMap(({id, reencoded}) => (reencoded === undefined ? [] : [{id: `${id} (again)`, wire: reencoded}]));
    expect(again.length).toBeGreaterThan(5);
    const requests = contract.storeResults.flatMap(({id, steps}) =>
      steps.flatMap(({exchanges}) =>
        exchanges.filter(({request}) => /Query$/.test(request.path)).map(({request}) => ({id, wire: JSON.stringify(JSON.parse(request.body).args[0])})),
      ),
    );
    expect(requests.length).toBeGreaterThan(80);
    expect(sent.length).toBeGreaterThan(300);
    expect(contradictions.length).toBeGreaterThan(10);
    expect(contradictions.filter((wire) => schemaErrors(schema, JSON.parse(wire)).length === 0)).toEqual([]);
    const wrong = [...contract.results.filter(({wire}) => wire !== undefined), ...again, ...requests, ...synced, ...sent.filter(({wire}) => !contradictions.includes(wire))]
      .flatMap(({id, wire}) => schemaErrors(schema, JSON.parse(wire)).map((error) => `${id}: ${error}`));
    expect(wrong).toEqual([]);
    const select = {v: WIRE_VERSION, shape: 'urn:s'};
    const grouped = {...select, op: 'select', requires: ['groupBy'], fields: [{hobby: {customKey: 'hobby'}}], groupBy: ['hobby']};
    const create = {v: WIRE_VERSION, op: 'create', shape: 'urn:s'};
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
      {v: WIRE_VERSION, shape: 'urn:s', graphs: ['graph/a']},
      {v: WIRE_VERSION, op: 'create', shape: 'urn:s', data: {a: {'@id': 'urn:a', '@note': 1}}},
      {v: WIRE_VERSION, op: 'ask', where: {name: 'x'}},
      {v: WIRE_VERSION, op: 'ask', subject: 'urn:s', minusEntries: [{where: {name: 'x'}}]},
      {kind: 'triples', subject: 'ex:a b'},
      {kind: 'triples', graphs: ['urn:g'], recordClass: 'Draft'},
      {kind: 'triples_terms', objects: ['A']},
      {kind: 'triples_terms', subject: 's', predicates: ['urn:p']},
      {kind: 'graph_patch', graph: 'urn:g', recordClass: 'urn:c', patch: {}},
      {kind: 'graph_drop', graph: 'urn:g', recordClass: 'Draft'},
      {kind: 'graph_replace', graph: 'urn:g', recordClass: 'urn:c', content: {mediaType: 'application/ld+json', text: '{}'}},
      ...[...PORTABLE_GRAPH_NAMES].map((graph) => ({kind: 'graph_drop', graph, recordClass: 'urn:c'})),
      {kind: 'graph_create', graph: 'urn:g', recordClass: 'urn:c', record: {contentHash: 'x'}},
      ...['yesterday Z', '2020-01-01T00:00:00Z', '12020-01-01T00:00:00.000Z'].map((date) => ({...select, where: {birthDate: {'@date': date}}})),
      ...[['not'], ['+', 1], ['NOW', 1], ['STRLEN', 'a', 'b'], ['IF', true, 1], ['CONCAT', 'a'], ['in']].map((where) => ({...select, where})),
      {...create, data: {a: {'@list': [{'@list': [1]}]}}},
      {...create, data: {a: {'@add': [{'@add': [1]}]}}},
      {...select, having: {hobby: 'x'}},
      {...select, groupOrderBy: [{field: 'hobby', direction: 'ASC'}]},
      {...select, groupBy: ['hobby']},
      {...select, op: 'select', requires: ['groupBy']},
      {...grouped, requires: ['sharedNodes']},
      {...select, op: 'select', requires: ['transactions'], fields: ['name']},
      {...select, op: 'select', requires: ['time-span'], fields: ['name']},
      {...select, fields: [{name: {sharedAs: ''}}]},
      {...select, where: ['Span.x', 1]},
      {...create, data: {a: {code: {'@value': 'A'}}}},
      {...grouped, fields: undefined},
      {...grouped, fields: []},
      {...select, requires: ['min'], fields: [{value: ['min', {'@path': 'name'}], customKey: 'x'}]},
      ...[{sortBy: [{name: 'ASC'}]}, {subject: 'urn:a'}, {one: true}, {nullSubject: true}].map((extra) => ({...grouped, ...extra})),
    ];
    const valid = [
      // A label may start with `@`; only the tags are taken, and those only in a nested node.
      {...create, data: {'@note': 'x'}},
      {...create, data: {'@id': 'x'}},
      {...select, where: {'@path': 1}},
      {...select, where: {birthDate: {'@date': '-000044-03-15T00:00:00.000Z'}}},
      grouped,
      {...grouped, requires: ['sharedNodes', 'groupBy', 'min', 'span']},
      {...select, where: {'^.name': {'@value': 'A', '@type': 'urn:code'}}},
      {kind: 'graph_create', graph: 'urn:g', recordClass: 'urn:c', record: {flags: [true, false], agents: [{id: 'urn:a'}]}},
    ];
    expect(valid.flatMap((json) => schemaErrors(schema, json))).toEqual([]);
    expect(refused.map((json) => JSON.parse(JSON.stringify(json))).filter((json) => schemaErrors(schema, json).length === 0)).toEqual([]);
  });

  test('numbers the blank nodes of N-Triples, and leaves a text that looks like one', () => {
    const lines = ['_:x1 <urn:p> _:x2 .', '<urn:s> <urn:p> "see _:x1" .', '_:x2 <urn:p> "_:x1 ." .', '<urn:s> <urn:p> _:x1 .'];
    expect(numbered(lines.join('\n')).split('\n')).toEqual(['_:b0 <urn:p> _:b1 .', lines[1], '_:b1 <urn:p> "_:x1 ." .', '<urn:s> <urn:p> _:b0 .']);
  });

  test('registers the built-in shapes core has, in its order', () => {
    expect(allBuiltInShapes.map(({shape}) => shape.id)).toEqual(builtInShapeIris());
  });

  test('hashes every kind of metadata a shape sync writes', () => {
    const assigned = [...readFileSync('src/shapes/syncShapes.ts', 'utf8').matchAll(/\bd\.(\w+) = /g)].map(([, key]) => key);
    // The generated constraints are written as objects, whole.
    const generated = readObjectKeys('src/shapes/singleOwnerConstraint.ts', ['ownerShapeData', 'buildSingleOwnerConstraints'], ['iri', 'data', 'inv']);
    expect(generated).toEqual(expect.arrayContaining(['targetObjectsOf', 'qualifiedMaxCount']));
    const written = new Set([...assigned, ...generated]);
    expect(written.size).toBeGreaterThan(40);
    const canonical = contract.shapeResults.filter(({id}) => id.startsWith('shape-hash.shapes/')).map((c) => c.canonical).join('\n');
    const without = [...written].filter((key) => !canonical.includes(`"${key}":`));
    if (without.length > 0) {
      fail(
        `A shape sync writes these keys, but no hash of the wire contract has them: ${without.join(', ')}.`,
        'Set them on a shape of src/test-helpers/wire-contract/moreShapes.ts (`Extended` for what no decorator sets): each shape there has a case with its hash. See AGENTS.md, "The wire contract".',
      );
    }
  });

  test('uses every feature a query can require', () => {
    const wires = contract.results.map(({wire}) => wire ?? '').join('\n');
    const written = ['groupBy', 'min', 'max', 'sharedNodes'];
    const evidence: Record<string, RegExp> = {
      shapelessDelete: /"mode":"shapeless"/,
      triplesPattern: /"kind":"triples",("subject":"[^"]*",)?"(predicate|object)":/,
      ask: /"op":"ask"/,
      triples: /"kind":"triples"/,
      triplesTerms: /"kind":"triples_terms"/,
    };
    for (const feature of ALL_QUERY_FEATURES) {
      expect(wires).toMatch(written.includes(feature) ? `"requires":["${feature}"` : (evidence[feature] ?? feature));
    }
  });
});
