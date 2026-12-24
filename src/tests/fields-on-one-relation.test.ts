import {describe, expect, test} from '@jest/globals';
import {Person} from '../test-helpers/query-fixtures';
import {lower} from '../queries/lower';
import {selectToSparql} from '../sparql/irToAlgebra';
import {mapSparqlSelectResult} from '../sparql/resultMapping';

/**
 * Fields that read one relation, computed fields of a sub-select and over a nested path: each keeps
 * its own values, on its own row, or the select is refused (report 126).
 */
const P = Person as any;
const E = 'linked://tmp/entities/';
const PROP = 'https://example.org/props/';
const chess = (f: any) => f.hobby.equals('Chess');

/** The SPARQL of a select, and its answer for these rows (a string starting with `p` and a digit is a node). */
const compile = (fields: (p: any) => unknown) => {
  const ir = lower(P.select(fields)) as any;
  const sparql = selectToSparql(ir);
  const answer = (...rows: Record<string, string | number>[]) =>
    mapSparqlSelectResult({
      head: {vars: []},
      results: {
        bindings: rows.map((row) => Object.fromEntries(Object.entries(row).map(([name, value]) => [name,
          typeof value === 'number'
            ? {type: 'literal', value: String(value), datatype: 'http://www.w3.org/2001/XMLSchema#integer'}
            : /^p\d$/.test(value) ? {type: 'uri', value: E + value} : {type: 'literal', value},
        ]))),
      },
    } as any, ir);
  return {sparql, answer};
};
const refused = (fields: (p: any) => unknown) => () => compile(fields).answer();
const node = (id: string, fields = {}) => ({id: E + id, ...fields});

describe('fields on one relation', () => {
  test('a count beside a field of the relation counts through its own variable', () => {
    for (const {sparql} of [
      compile((p) => ({names: p.friends.name, n: p.friends.size()})),
      compile((p) => ({n: p.friends.size(), all: p.friends})),
      compile((p) => ({n: p.friends.size(), names: p.friends.select((f: any) => [f.name])})),
    ]) {
      const counted = sparql.match(/COUNT\(DISTINCT \?(\w+)\)/)![1];
      expect(sparql).toContain(`<${PROP}hasFriend> ?${counted} .`);
      expect(sparql.match(/GROUP BY (.*)/)![1].split(' ')).not.toContain(`?${counted}`);
    }
    const {answer} = compile((p) => ({names: p.friends.name, n: p.friends.size()}));
    expect(answer(
      {a0: 'p1', a1: 'p2', a1_name: 'Moa', a2: 2, a2_agg: 2},
      {a0: 'p1', a1: 'p3', a1_name: 'Jinx', a2: 2, a2_agg: 2},
    )).toEqual([node('p1', {n: 2, friends: [node('p2', {names: 'Moa'}), node('p3', {names: 'Jinx'})]})]);
  });

  test('a filtered field and the relation itself are read apart', () => {
    const {sparql} = compile((p) => ({chess: p.friends.where(chess).name, all: p.friends}));
    expect(sparql).toContain(`?a0 <${PROP}hasFriend> ?a0_friends .`);
  });

  test('fields with the same filter share a traversal', () => {
    const {sparql} = compile((p) => [p.friends.where(chess).name, p.friends.where(chess).hobby]);
    expect(sparql.match(/hasFriend/g)).toHaveLength(1);
  });

  test('two answers under one key are refused', () => {
    expect(refused((p) => [p.friends.name, p.friends.size()])).toThrow(/Duplicate result key "friends".*a name of its own/);
    expect(refused((p) => [p.friends.where(chess).name, p.friends])).toThrow(/Duplicate result key "friends"/);
    expect(refused((p) => ({a: p.friends.where(chess).name, b: p.friends.name}))).toThrow(/two different filters/);
    expect(refused((p) => p.friends.select((f: any) => [f.friends.name, f.friends.size()])))
      .toThrow(/Duplicate result key "friends.friends"/);
  });

  test('the relation beside a field through it is one group, as before', () => {
    const {answer} = compile((p) => [p.friends, p.friends.hobby]);
    expect(answer({a0: 'p1', a1: 'p2', a1_hobby: 'Jogging'}))
      .toEqual([node('p1', {friends: [node('p2', {hobby: 'Jogging'})]})]);
  });

  test('a maximum over a relation is one per row, beside another field too', () => {
    const {sparql} = compile((p) => ({name: p.name, last: p.friends.name.max()}));
    expect(sparql).toMatch(/SELECT \?a0 \(MAX\(\?a2_name\) AS \?a1_value\) WHERE \{[^}]*\} GROUP BY \?a0\n/);
  });

  test('a filter on the counted relation neither splits nor filters the count', () => {
    const q = P.select((p: any) => ({name: p.name, n: p.friends.size()})).where((p: any) => p.friends.name.equals('Moa'));
    expect(selectToSparql(lower(q) as any)).toMatch(/\{\s*\?a0 <[^>]*hasFriend> \?a2 \.\s*\} GROUP BY \?a0\n/);
  });
});

describe('a computed field of a sub-select', () => {
  test('belongs to the member', () => {
    const {sparql, answer} = compile((p) => p.friends.select((f: any) => ({name: f.name, long: f.name.strlen()})));
    const long = sparql.match(/AS \?(\w+)\)/)![1];
    expect(answer(
      {a0: 'p1', a1: 'p2', a1_name: 'Moa', [long]: 3},
      {a0: 'p1', a1: 'p3', a1_name: 'Jinx', [long]: 4},
      {a0: 'p4'},
    )).toEqual([
      node('p1', {friends: [node('p2', {name: 'Moa', long: 3}), node('p3', {name: 'Jinx', long: 4})]}),
      node('p4', {friends: []}),
    ]);
  });

  test('also without a plain field beside it, two levels deep, and for an aggregate', () => {
    const deep = compile((p) => p.friends.select((f: any) => [f.friends.select((g: any) => ({up: g.name.ucase()}))]));
    expect(deep.answer({a0: 'p1', a1: 'p2', a2: 'p3', [deep.sparql.match(/AS \?(\w+)\)/)![1]]: 'JINX'}))
      .toEqual([node('p1', {friends: [node('p2', {friends: [node('p3', {up: 'JINX'})]})]})]);
    const count = compile((p) => p.friends.select((f: any) => ({n: f.friends.size()})));
    expect(count.sparql).toMatch(/GROUP BY \?a0 \?a1$/);
    expect(count.answer({a0: 'p1', a1: 'p2', a1_agg: 2})).toEqual([node('p1', {friends: [node('p2', {n: 2})]})]);
    const last = compile((p) => p.friends.select((f: any) => ({last: f.friends.name.max()})));
    expect(last.sparql).toMatch(/SELECT \?a1 \(MAX\(\?a3_name\) AS \?a2_value\) WHERE \{[^}]*\} GROUP BY \?a1\n/);
  });
});

describe('a computed field over a nested path', () => {
  test('keeps the rows without the relation', () => {
    const {sparql} = compile((p) => ({long: p.bestFriend.name.strlen()}));
    expect(sparql).toMatch(/OPTIONAL \{\n\s+\?a0 <[^>]*bestFriend> \?a1 \./);
    expect(compile((p) => p.friends.friends.size()).sparql).toMatch(/OPTIONAL \{\n\s+\?a0 <[^>]*hasFriend> \?a1 \./);
  });

  test('unless a filter requires it', () => {
    const q = P.select((p: any) => ({long: p.bestFriend.name.strlen()})).where((p: any) => p.bestFriend.name.equals('Moa'));
    expect(selectToSparql(lower(q) as any)).not.toContain('OPTIONAL');
  });
});
