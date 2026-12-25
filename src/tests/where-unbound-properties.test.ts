/**
 * A where clause reads a property OPTIONAL unless its filter rejects every row without it,
 * in every filter block: a select's where, an update-where's, a delete-where's, and the
 * filter of an EXISTS (`.some()` / `.every()`) or MINUS block.
 *
 * Joined as a required triple, a property the filter tests for absence can never be absent:
 * `update(…).where(x => x.p.isNotDefined())` matched nothing, so a conditional update guarded by
 * "this is not set" never ran; `.some(f => f.p.isNotDefined())` never held and
 * `.every(f => f.p.isDefined())` always did.
 */
import {describe, expect, test, beforeEach, afterAll} from '@jest/globals';
import {Person, tmpEntityBase, personClass, propBase} from '../test-helpers/query-fixtures';
import {captureQuery} from '../test-helpers/query-capture-store';
import {deleteWhereToSparql, selectToSparql, updateWhereToSparql} from '../sparql/irToAlgebra';
import {mapSparqlSelectResult} from '../sparql/resultMapping';
import type {
  IRDeleteWhereMutation,
  IRSelectQuery,
  IRUpdateWhereMutation,
  ResultRow,
} from '../queries/IntermediateRepresentation';
import {
  createTestDataset,
  loadTestData,
  executeSparqlQuery,
  executeSparqlUpdate,
  clearAllData,
} from '../test-helpers/fuseki-test-store';
import {describeFuseki, fusekiLive} from '../test-helpers/fuseki-live';
import '../ontologies/rdf';
import '../ontologies/xsd';

const ENT = tmpEntityBase;
const PROP = propBase;
const RDF_TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type';
const XSD_DATETIME = 'http://www.w3.org/2001/XMLSchema#dateTime';
const CUTOFF = new Date('2026-01-01T00:00:00.000Z');

// p1 has a hobby, an old birth date, a best friend (p2) and a friend with a hobby (p1 itself).
// p2 has no hobby, a recent birth date, a best friend (p3) and a friend without a hobby (p3).
// p3 has no hobby, no birth date, no best friend and no friends.
const DATA = `
<${ENT}p1> <${RDF_TYPE}> <${personClass.id}> .
<${ENT}p1> <${PROP}name> "Semmy" .
<${ENT}p1> <${PROP}hobby> "Reading" .
<${ENT}p1> <${PROP}birthDate> "2020-01-01T00:00:00.000Z"^^<${XSD_DATETIME}> .
<${ENT}p1> <${PROP}bestFriend> <${ENT}p2> .
<${ENT}p1> <${PROP}hasFriend> <${ENT}p1> .
<${ENT}p2> <${RDF_TYPE}> <${personClass.id}> .
<${ENT}p2> <${PROP}name> "Moa" .
<${ENT}p2> <${PROP}birthDate> "2030-01-01T00:00:00.000Z"^^<${XSD_DATETIME}> .
<${ENT}p2> <${PROP}bestFriend> <${ENT}p3> .
<${ENT}p2> <${PROP}hasFriend> <${ENT}p3> .
<${ENT}p3> <${RDF_TYPE}> <${personClass.id}> .
<${ENT}p3> <${PROP}name> "Jinx" .
`.trim();

const queries = {
  // The guard of a compare-and-set: write only where the property is not set yet.
  updateUnset: () => (Person as any).update({hobby: 'Chess'}).where((p: any) => p.hobby.isNotDefined()),
  updateSet: () => (Person as any).update({hobby: 'Chess'}).where((p: any) => p.hobby.isDefined()),
  // Unset, or set to a value that has lapsed, next to a required test.
  updateUnsetOrLapsed: () =>
    (Person as any)
      .update({hobby: 'Chess'})
      .where((p: any) => p.name.equals('Jinx').or(p.name.equals('Moa')).and(p.birthDate.isNotDefined().or(p.birthDate.lt(CUTOFF)))),
  // The one node by id, only while the property is unset.
  updateOneUnset: (id: string) => () =>
    (Person as any).update({hobby: 'Chess'}).where((p: any) => p.equals({id}).and(p.hobby.isNotDefined())),
  updateNestedUnset: () =>
    (Person as any).update({hobby: 'Chess'}).where((p: any) => p.bestFriend.hobby.isNotDefined()),
  updateSomeFriendUnset: () =>
    (Person as any).update({hobby: 'Chess'}).where((p: any) => p.friends.some((f: any) => f.hobby.isNotDefined())),
  updateEquals: () => (Person as any).update({hobby: 'Chess'}).where((p: any) => p.hobby.equals('Reading')),
  deleteNoBestFriend: () => (Person as any).deleteWhere((p: any) => p.bestFriend.isNotDefined()),
  deleteMoaWithoutHobby: () => (Person as any).deleteWhere((p: any) => p.hobby.isNotDefined().and(p.name.equals('Moa'))),
  selectSomeFriendUnset: () => Person.select((p) => [p.name]).where((p) => p.friends.some((f) => f.hobby.isNotDefined())),
  selectEveryFriendSet: () => Person.select((p) => [p.name]).where((p) => p.friends.every((f) => f.hobby.isDefined())),
  selectMinusUnset: () => Person.select((p) => [p.name]).minus((p) => p.hobby.isNotDefined()),
};

const updateSparql = async (factory: () => unknown) =>
  updateWhereToSparql((await captureQuery(factory as () => any)) as IRUpdateWhereMutation);
const deleteSparql = async (factory: () => unknown) =>
  deleteWhereToSparql((await captureQuery(factory as () => any)) as IRDeleteWhereMutation);
const selectSparql = async (factory: () => unknown) =>
  selectToSparql((await captureQuery(factory as () => any)) as IRSelectQuery);

/** The WHERE of a generated update or delete. */
const whereOf = (sparql: string) => sparql.slice(sparql.indexOf('\nWHERE {'));
/** `?s <p> ?o .` alone inside an OPTIONAL, at any depth. */
const optionalTriple = (s: string, p: string, o: string) =>
  new RegExp(`OPTIONAL \\{\\s*\\?${s} <${PROP}${p}> \\?${o} \\.\\s*\\}`);
const occurrences = (text: string, needle: string) => text.split(needle).length - 1;

describe('update-where: a property the filter tests for absence is OPTIONAL', () => {
  test('isNotDefined() reads the property in an OPTIONAL, not as a required triple', async () => {
    const where = whereOf(await updateSparql(queries.updateUnset));
    expect(where).toMatch(optionalTriple('a0', 'hobby', 'a0_hobby'));
    expect(occurrences(where, `?a0 <${PROP}hobby> ?a0_hobby .`)).toBe(1);
    expect(where).toContain('FILTER(!(BOUND(?a0_hobby)))');
  });

  test('isDefined() too: BOUND tests the binding, so the filter keeps the rows it needs', async () => {
    const where = whereOf(await updateSparql(queries.updateSet));
    expect(where).toMatch(optionalTriple('a0', 'hobby', 'a0_hobby'));
    expect(where).toContain('FILTER(BOUND(?a0_hobby))');
  });

  test('beside a required test: that property stays required, the OR-ed one is OPTIONAL', async () => {
    const where = whereOf(await updateSparql(queries.updateUnsetOrLapsed));
    expect(where).not.toMatch(optionalTriple('a0', 'name', 'a0_name'));
    expect(where).toContain(`?a0 <${PROP}name> ?a0_name .`);
    expect(where).toMatch(optionalTriple('a0', 'birthDate', 'a0_birthDate'));
  });

  test('a nested path: the traversal is required, the tested property OPTIONAL', async () => {
    const where = whereOf(await updateSparql(queries.updateNestedUnset));
    expect(where).not.toMatch(optionalTriple('a0', 'bestFriend', 'a1'));
    expect(where).toContain(`?a0 <${PROP}bestFriend> ?a1 .`);
    expect(where).toMatch(optionalTriple('a1', 'hobby', 'a1_hobby'));
  });

  test('inside .some(): the property is OPTIONAL inside the EXISTS block', async () => {
    const where = whereOf(await updateSparql(queries.updateSomeFriendUnset));
    const exists = where.slice(where.indexOf('EXISTS {'));
    expect(exists).toMatch(optionalTriple('a1', 'hobby', 'a1_hobby'));
  });

  test('a filter that rejects rows without the property keeps it required (unchanged)', async () => {
    const where = whereOf(await updateSparql(queries.updateEquals));
    expect(where).toContain(`?a0 <${PROP}hobby> ?a0_hobby .`);
    expect(where).not.toMatch(optionalTriple('a0', 'hobby', 'a0_hobby'));
  });
});

describe('delete-where: a property the filter tests for absence is OPTIONAL', () => {
  test('isNotDefined() on a relation', async () => {
    const where = whereOf(await deleteSparql(queries.deleteNoBestFriend));
    expect(where).toMatch(optionalTriple('a0', 'bestFriend', 'a0_bestFriend'));
    expect(where).toContain('FILTER(!(BOUND(?a0_bestFriend)))');
  });

  test('AND-ed with a required test: only the tested-for-absence property is OPTIONAL', async () => {
    const where = whereOf(await deleteSparql(queries.deleteMoaWithoutHobby));
    expect(where).toMatch(optionalTriple('a0', 'hobby', 'a0_hobby'));
    expect(where).not.toMatch(optionalTriple('a0', 'name', 'a0_name'));
  });
});

describe('select: EXISTS and MINUS blocks follow the same rule as the where', () => {
  test('.some(f => f.x.isNotDefined()): OPTIONAL inside the EXISTS', async () => {
    const sparql = await selectSparql(queries.selectSomeFriendUnset);
    expect(sparql.slice(sparql.indexOf('EXISTS {'))).toMatch(optionalTriple('a1', 'hobby', 'a1_hobby'));
  });

  test('.every(f => f.x.isDefined()): OPTIONAL inside the NOT EXISTS', async () => {
    const sparql = await selectSparql(queries.selectEveryFriendSet);
    expect(sparql).toContain('FILTER(!(EXISTS {');
    expect(sparql.slice(sparql.indexOf('EXISTS {'))).toMatch(optionalTriple('a1', 'hobby', 'a1_hobby'));
  });

  test('.minus(p => p.x.isNotDefined()): OPTIONAL inside the MINUS', async () => {
    const sparql = await selectSparql(queries.selectMinusUnset);
    expect(sparql.slice(sparql.indexOf('MINUS {'))).toMatch(optionalTriple('a0', 'hobby', 'a0_hobby'));
  });
});

// ---------------------------------------------------------------------------
// Against a live store: which nodes each statement reaches
// ---------------------------------------------------------------------------

beforeEach(async () => {
  if (!fusekiLive) return;
  await createTestDataset();
  await clearAllData();
  await loadTestData(DATA);
}, 30000);

afterAll(async () => {
  if (fusekiLive) await clearAllData();
});

/** Each person's hobby, by local id (`-` when it has none). */
async function hobbies(): Promise<Record<string, string>> {
  const res = await executeSparqlQuery(
    `SELECT ?s ?h WHERE { ?s <${RDF_TYPE}> <${personClass.id}> . OPTIONAL { ?s <${PROP}hobby> ?h } }`,
  );
  const out: Record<string, string> = {};
  for (const b of res.results.bindings) out[b.s.value.slice(ENT.length)] = b.h?.value ?? '-';
  return out;
}

async function people(): Promise<string[]> {
  const res = await executeSparqlQuery(`SELECT ?s WHERE { ?s <${RDF_TYPE}> <${personClass.id}> }`);
  return res.results.bindings.map((b: any) => b.s.value.slice(ENT.length)).sort();
}

async function names(factory: () => unknown): Promise<string[]> {
  const ir = (await captureQuery(factory as () => any)) as IRSelectQuery;
  const rows = mapSparqlSelectResult(await executeSparqlQuery(selectToSparql(ir)), ir) as ResultRow[];
  return rows.map((r) => r.name as string).sort();
}

describeFuseki('a where clause testing for an unset property', () => {
  test('update where isNotDefined(): writes the nodes without it, and only those', async () => {
    await executeSparqlUpdate(await updateSparql(queries.updateUnset));
    expect(await hobbies()).toEqual({p1: 'Reading', p2: 'Chess', p3: 'Chess'});
  });

  test('update where isDefined(): writes the node with it', async () => {
    await executeSparqlUpdate(await updateSparql(queries.updateSet));
    expect(await hobbies()).toEqual({p1: 'Chess', p2: '-', p3: '-'});
  });

  test('compare and set by id: the first write wins, a second one finds it set', async () => {
    await executeSparqlUpdate(await updateSparql(queries.updateOneUnset(`${ENT}p2`)));
    expect(await hobbies()).toEqual({p1: 'Reading', p2: 'Chess', p3: '-'});
    // p1 already has one: the guard holds it back.
    await executeSparqlUpdate(await updateSparql(queries.updateOneUnset(`${ENT}p1`)));
    expect(await hobbies()).toEqual({p1: 'Reading', p2: 'Chess', p3: '-'});
  });

  test('unset OR lapsed, AND a required test: the unset one and not the current one', async () => {
    // Jinx has no birth date (unset); Moa's is after the cutoff (not lapsed); Semmy is not named.
    await executeSparqlUpdate(await updateSparql(queries.updateUnsetOrLapsed));
    expect(await hobbies()).toEqual({p1: 'Reading', p2: '-', p3: 'Chess'});
  });

  test('a nested path: the node whose best friend has no hobby', async () => {
    // p1's best friend p2 has none; p2's best friend p3 has none; p3 has no best friend.
    await executeSparqlUpdate(await updateSparql(queries.updateNestedUnset));
    expect(await hobbies()).toEqual({p1: 'Chess', p2: 'Chess', p3: '-'});
  });

  test('update where .some(friend without a hobby)', async () => {
    await executeSparqlUpdate(await updateSparql(queries.updateSomeFriendUnset));
    expect(await hobbies()).toEqual({p1: 'Reading', p2: 'Chess', p3: '-'});
  });

  test('a required test still matches as before', async () => {
    await executeSparqlUpdate(await updateSparql(queries.updateEquals));
    expect(await hobbies()).toEqual({p1: 'Chess', p2: '-', p3: '-'});
  });

  test('delete where isNotDefined(): deletes the node without it', async () => {
    await executeSparqlUpdate(await deleteSparql(queries.deleteNoBestFriend));
    expect(await people()).toEqual(['p1', 'p2']);
  });

  test('delete where isNotDefined() AND a required test', async () => {
    await executeSparqlUpdate(await deleteSparql(queries.deleteMoaWithoutHobby));
    expect(await people()).toEqual(['p1', 'p3']);
  });

  test('select .some(f => f.hobby.isNotDefined())', async () => {
    expect(await names(queries.selectSomeFriendUnset)).toEqual(['Moa']);
  });

  test('select .every(f => f.hobby.isDefined()): vacuously true without friends, false for a friend without one', async () => {
    expect(await names(queries.selectEveryFriendSet)).toEqual(['Jinx', 'Semmy']);
  });

  test('select .minus(p => p.hobby.isNotDefined())', async () => {
    expect(await names(queries.selectMinusUnset)).toEqual(['Semmy']);
  });
});
