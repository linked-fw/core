import {describe, expect, test} from '@jest/globals';
import {Person} from '../test-helpers/query-fixtures';
import {fromJSON} from '../queries/fromJSON';
import {lower} from '../queries/lower';
import {selectToSparql} from '../sparql/irToAlgebra';
import {mapSparqlSelectResult} from '../sparql/resultMapping';

/**
 * A filter or a `.size()` on a path is written, or refused; never dropped (report 126, findings
 * 6, 31 and 32).
 */
const wire = (q: {toJSON(): unknown}) => JSON.parse(JSON.stringify(q)) as any;
const sparql = (q: unknown) => selectToSparql(lower(q as any) as any);
const P = Person as any;
const moa = (f: any) => f.name.equals('Moa');
const chess = (f: any) => f.hobby.equals('Chess');
const where = (condition: (p: any) => unknown) => wire(P.select((p: any) => p.name).where(condition)).where;

const sameAfterRoundTrip = (q: any) => {
  const back = fromJSON(wire(q)) as any;
  expect(wire(back)).toEqual(wire(q));
  expect(sparql(back)).toBe(sparql(q));
};

describe('.size() of a filtered path', () => {
  test('keeps the filter on the wire and counts what it keeps', () => {
    const q = P.select((p: any) => p.friends.where(moa).size());
    expect(wire(q).fields).toEqual([{friends: {aggregation: 'count', where: {name: 'Moa'}, whereIndex: 0}}]);
    expect(sparql(q)).toContain('COUNT(DISTINCT ?a1)');
    expect(sparql(q)).toContain('FILTER(?a1_name = "Moa")');
    expect(sparql(q)).toMatch(/GROUP BY \?a0$/);
    sameAfterRoundTrip(q);
  });

  test('a filter on an earlier segment counts below the members it keeps', () => {
    const q = P.select((p: any) => p.friends.where(moa).friends.size());
    expect(wire(q).fields).toEqual([{'friends.friends': {aggregation: 'count', where: {name: 'Moa'}, whereIndex: 0}}]);
    expect(sparql(q)).toContain('COUNT(DISTINCT ?a1_friends)');
    expect(sparql(q)).toContain('FILTER(?a1_name = "Moa")');
    sameAfterRoundTrip(q);
  });

  test('does not filter another count or field of the same relation', () => {
    const q = P.select((p: any) => ({
      all: p.friends.size(),
      moas: p.friends.where(moa).size(),
      chess: p.friends.where(chess).size(),
    }));
    expect(sparql(q)).toContain(
      'SELECT ?a0 (COUNT(DISTINCT ?a0_friends) AS ?a1_agg) (COUNT(DISTINCT ?a1) AS ?a2_agg) (COUNT(DISTINCT ?a2) AS ?a3)',
    );
    sameAfterRoundTrip(q);
    const beside = sparql(P.select((p: any) => ({m: p.friends.where(moa).name, n: p.friends.size()})));
    expect(beside).toContain('COUNT(DISTINCT ?a2)');
    expect(beside).toMatch(/\{\s*\?a0 <[^>]*hasFriend> \?a2 \.\s*\} GROUP BY \?a0\n/);
  });

  test('in a sub-select it lands on the member, also when its alias is renamed', () => {
    const q = P.select((p: any) => p.friends.select((f: any) => ({n: f.name, k: f.friends.where(moa).size()})));
    const ir = lower(q) as any;
    expect(selectToSparql(ir)).toContain('(COUNT(DISTINCT ?a2) AS ?a2_agg) ?a1');
    const iri = (value: string) => ({type: 'uri', value});
    const rows = mapSparqlSelectResult({
      head: {vars: []},
      results: {bindings: [{
        a0: iri('urn:p1'),
        a1: iri('urn:p2'),
        a1_name: {type: 'literal', value: 'Moa'},
        a2_agg: {type: 'literal', value: '3', datatype: 'http://www.w3.org/2001/XMLSchema#integer'},
      }]},
    } as any, ir);
    expect(rows).toEqual([{id: 'urn:p1', friends: [{id: 'urn:p2', n: 'Moa', k: 3}]}]);
  });
});

describe('.size() as a value', () => {
  test('is a count as an argument and as the first operand', () => {
    const friends = ['count', {'@path': 'friends'}];
    const nicks = ['count', {'@path': 'nickNames'}];
    expect(where((p) => p.friends.size().equals(p.nickNames.size()))).toEqual(['=', friends, nicks]);
    expect(where((p) => p.hobby.equals(p.friends.size()))).toEqual({hobby: friends});
    sameAfterRoundTrip(P.select((p: any) => p.name).where((p: any) => p.hobby.equals(p.friends.size())));
    expect(where((p) => p.friends.size().oneOf([2, 3]))).toEqual(['in', friends, 2, 3]);
  });

  test('an update refuses it as a stored value, instead of storing the relation', () => {
    const q = Person.update((p: any) => ({hobby: p.hobby.concat(p.friends.size())})).for({id: 'urn:p1'});
    expect(() => lower(q)).toThrow(/An update value cannot be an aggregate/);
  });
});

describe('a filter before a quantifier', () => {
  test('is part of what a member must satisfy', () => {
    const both = {name: 'Moa', hobby: 'Chess'};
    expect(where((p) => p.friends.where(moa).some(chess))).toEqual({'friends.some': both});
    expect(where((p) => p.friends.where(moa).none(chess))).toEqual({'friends.none': both});
    expect(where((p) => p.friends.where(moa).every(chess))).toEqual({
      'friends.none': {and: [{name: 'Moa'}, {not: {hobby: 'Chess'}}]},
    });
  });

  test('takes a quantifier on either side', () => {
    const hasMoa = (f: any) => f.friends.some(moa);
    const expected = {and: [{'friends.some': {name: 'Moa'}}, {hobby: 'Chess'}]};
    expect(where((p) => p.friends.where(hasMoa).some(chess))).toEqual({'friends.some': expected});
    expect(where((p) => p.friends.where(chess).some(hasMoa))).toEqual({'friends.some': expected});
  });
});

test('a filter before preloadFor is kept', () => {
  const card = {query: P.select((p: any) => ({name: p.name}))};
  const q = P.select((p: any) => p.bestFriend.friends.where(moa).preloadFor(card));
  expect(wire(q).fields).toEqual([
    {'bestFriend.friends': {where: {name: 'Moa'}, whereIndex: 1, fields: [{name: {customKey: 'name'}}]}},
  ]);
  sameAfterRoundTrip(q);
});

describe('a filter the wire cannot carry is refused', () => {
  const refused = /The inline filter on "(friends|hobby)" cannot be used in/;
  test.each<[string, (p: any) => unknown]>([
    ['a comparison', (p) => p.friends.where(moa).name.equals('X')],
    ['an argument', (p) => p.name.equals(p.hobby.where((h: any) => h.equals('Chess')))],
    ['a count in a condition', (p) => p.friends.where(moa).size().gt(1)],
    ['a quantifier further on', (p) => p.friends.where(moa).friends.some(chess)],
  ])('%s', (_name, condition) => {
    expect(() => where(condition)).toThrow(refused);
  });

  test('a computed value and a minus path', () => {
    expect(() => wire(P.select((p: any) => ({x: p.friends.where(moa).name.min()})))).toThrow(refused);
    const minus = (path: (p: any) => unknown) => wire(P.select((p: any) => p.name).minus(path));
    expect(() => minus((p) => p.friends.where(moa))).toThrow(refused);
    expect(() => minus((p) => [p.friends.where(moa)])).toThrow(refused);
    expect(() => minus((p) => p.friends.size())).toThrow(/cannot test a `.size\(\)`/);
  });
});
