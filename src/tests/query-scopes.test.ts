/**
 * The SPARQL and DSL-JSON of queries whose scopes use each other: paths of the callbacks around
 * one, `Shape.match()`, filters through a relation, filtered sizes and paths that share a node.
 * Their answers are checked against a store in `query-scopes-fuseki.test.ts`.
 */
import {afterEach, describe, expect, jest, test} from '@jest/globals';
import {InMemoryDataset} from '../memory/InMemoryDataset';
import {FieldSet} from '../queries/FieldSet';
import {lower} from '../queries/lower';
import {QueryBuilder} from '../queries/QueryBuilder';
import {queryDependencies} from '../queries/queryDependencies';
import type {IRSelectQuery} from '../queries/IntermediateRepresentation';
import {selectToSparql} from '../sparql/irToAlgebra';
import {Person} from '../test-helpers/query-fixtures';
import {ScopeDistrict as District, ScopeOwner as Owner, ScopeShop as Shop} from '../test-helpers/scope-fixtures';

const sparql = (query: unknown) =>
  selectToSparql(lower(query as any) as IRSelectQuery)
    .replace(/PREFIX .*\n/g, '')
    .replace(/https:\/\/example\.org\/scopes\//g, '')
    .replace(/\s+/g, ' ')
    .trim();
const wire = (query: {toJSON(): unknown}) => JSON.parse(JSON.stringify(query.toJSON()));
/** The SPARQL of a query, which its DSL-JSON must give too. */
const both = (query: {toJSON(): unknown}) => {
  const text = sparql(query);
  expect(sparql(QueryBuilder.fromJSON(wire(query)))).toBe(text);
  return text;
};

afterEach(() => jest.restoreAllMocks());

describe('paths of the callbacks around one', () => {
  test('a relation filter reads the row, inside its own block', () => {
    const query = District.select((d) => ({own: d.shops.where((s) => s.at.lte(d.to))}));
    expect(wire(query).fields).toEqual([
      {shops: {customKey: 'own', where: {at: {'<=': {'@path': '^.to'}}}, whereIndex: 0}},
    ]);
    const text = both(query);
    expect(text).toContain('?a0 <to> ?a0_to');
    expect(text).toMatch(/FILTER\(\?a1_at <= \?a0_to\)/);
  });

  test('two scopes out', () => {
    const query = District.select((d) => ({
      shops: d.shops.select((s) => ({others: Shop.match((o) => o.owner.equals(s.owner).and(o.at.gt(d.to)))})),
    }));
    const json = JSON.stringify(wire(query));
    expect(json).toContain('"@path":"^.owner"');
    expect(json).toContain('"@path":"^.^.to"');
    both(query);
  });

  test('a path past the outermost query is refused', () => {
    const json = wire(District.select((d) => ({own: d.shops.where((s) => s.at.lte(d.to))})));
    json.fields[0].shops.where.at['<=']['@path'] = '^.^.to';
    expect(() => sparql(QueryBuilder.fromJSON(json))).toThrow();
  });
});

describe('Shape.match', () => {
  test('is a set of the nodes that fit the row, optional like a relation', () => {
    const query = District.select((d) => ({
      name: d.name,
      found: Shop.match((s) => s.at.gte(d.from).and(s.at.lte(d.to))).select((s) => [s.name]),
    }));
    expect(wire(query).fields[1]).toEqual({
      'match(ScopeShop)': {
        customKey: 'found',
        where: expect.anything(),
        whereIndex: 0,
        fields: ['name'],
      },
    });
    const text = both(query);
    expect(text).toContain('?a1 rdf:type <Shop>');
    expect(text.indexOf('OPTIONAL')).toBeLessThan(text.indexOf('?a1 rdf:type <Shop>'));
  });

  test('tests a row', () => {
    const text = both(Shop.select((s) => s.name).where((s) => District.match((d) => s.at.gte(d.from)).some()));
    expect(text).toMatch(/EXISTS \{.*rdf:type <District>.*FILTER\(\?a0_at >= \?a1_from && BOUND\(\?a1\)\)/);
  });

  test('needs a query around it', () => {
    expect(() => Shop.match()).toThrow();
  });

  test('stands in a minus condition', () => {
    const text = both(Shop.select((s) => s.name).minus((s) => District.match((d) => d.name.equals(s.name)).some()));
    expect(text).toMatch(/MINUS \{.*EXISTS \{.*rdf:type <District>/);
  });

  test('is refused by the store in memory, which would read it as the node\'s own type', async () => {
    await expect(District.select(() => ({found: Shop.match()})).exec(new InMemoryDataset() as any)).rejects.toThrow('Shape.match()');
  });

  test('an unknown shape in DSL-JSON is refused', () => {
    const json = wire(District.select(() => ({found: Shop.match()})));
    json.fields = [{'match(Nowhere)': {customKey: 'found'}}];
    expect(() => QueryBuilder.fromJSON(json)).toThrow("Unknown shape 'Nowhere'");
  });
});

describe('paths that share a node', () => {
  const shared = () => District.select((d) => [d.name, d.patron.as('who'), d.shops.owner.as('who')]);

  test('read one variable, without a filter', () => {
    const query = shared();
    expect(wire(query)).toMatchObject({
      op: 'select',
      requires: ['sharedNodes'],
      fields: ['name', {patron: {sharedAs: 'who'}}, {'shops.owner': {sharedAs: 'who'}}],
    });
    const text = both(query);
    expect(text).toContain('?a0 <patron> ?a0_patron .');
    expect(text).toContain('?a1 <owner> ?a0_patron .');
    expect(text).not.toContain('FILTER');
  });

  test('matches() takes the name, or the path that has it', () => {
    const text = both(shared());
    expect(both(District.select((d) => [d.name, d.patron.as('who'), d.shops.owner.matches('who')]))).toBe(text);
    expect(
      both(
        District.select((d) => {
          const who = d.patron.as('who');
          return [d.name, who, d.shops.owner.matches(who)];
        }),
      ),
    ).toBe(text);
    expect(() => District.select((d) => d.shops.owner.matches(d.patron)).toJSON()).toThrow('needs a named path');
  });

  test('matches() of a string is still the pattern test', () => {
    expect(both(Shop.select((s) => s.at).where((s) => s.name.matches('^B')))).toContain('REGEX(?a0_name, "^B")');
  });

  test('by path in a field list, and kept when field sets are merged', () => {
    const text = both(shared());
    const fields = ['name', {path: 'patron', as: 'who'}, {path: 'shops.owner', as: 'who'}];
    expect(both(QueryBuilder.from(District).select(fields))).toBe(text);
    const merged = FieldSet.merge([
      FieldSet.for(District.shape, ['name', {path: 'patron', as: 'who'}]),
      FieldSet.for(District.shape, [{path: 'shops.owner', as: 'who'}]),
    ]);
    expect(both(QueryBuilder.from(District).select(merged))).toBe(text);
  });

  test('a node a nested select reads is compared', () => {
    const text = both(
      District.select((d) => ({owners: d.shops.owner.as('who').select((o) => [o.name]), patron: d.patron.as('who')})),
    );
    expect(text).toMatch(/FILTER\(SAMETERM\((\?a\d, \?a0_patron|\?a0_patron, \?a\d)\)\)/);
  });

  test('one path with the name is warned about, and stays optional', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const text = sparql(District.select((d) => [d.name, d.patron.as('who')]));
    expect(text).toContain('OPTIONAL { ?a0 <patron> ?a0_patron . }');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("named .as('who')"));
  });

  test('beside an aggregate the two are compared as terms, not as values', () => {
    const text = both(
      District.select((d) => ({name: d.name.as('n'), city: d.patron.city.as('n'), shops: d.shops.size()})),
    );
    expect(text).toMatch(/SAMETERM\(/);
    expect(text).not.toMatch(/\?a0_name = /);
  });

  test('a literal path takes another as its end, by type too', () => {
    const text = both(
      District.select((d) => {
        const name = d.name.as('n');
        return {name, city: d.patron.city.matches(name)};
      }),
    );
    expect(text).toContain('<city> ?a0_name');
  });

  test('a live query depends on every end as a filter', () => {
    const {filter} = queryDependencies(District.select((d) => ({name: d.name.as('n'), city: d.patron.city.as('n')})) as any);
    for (const path of ['name', 'city', 'patron']) expect(filter).toContain(`https://example.org/scopes/${path}`);
  });

  test('a count and an existence test refuse them instead of leaving them out', async () => {
    expect(() => shared().toCount()).toThrow("one node (.as('who'))");
    await expect((async () => shared().exists())()).rejects.toThrow("one node (.as('who'))");
    const warned = District.select((d) => [d.name, d.patron.as('who')]);
    expect(() => warned.toCount()).not.toThrow();
  });

  test('the node\'s types and a set of values can be named and matched', () => {
    const types = both(QueryBuilder.from(District).select([{path: '$type', as: 't'}, {path: 'patron.$type', as: 't'}]));
    expect(types).not.toContain('FILTER');
    expect(types.match(/\?a\d rdf:type \?a0__type \./g)).toHaveLength(2);
    const byName = both(District.select((d) => [d.shops.tags.as('t'), d.name.as('t')]));
    expect(both(District.select((d) => [d.shops.tags.as('t'), d.name.matches(d.shops.tags.as('t'))]))).toBe(byName);
    const set = both(District.select((d) => [d.name.as('t'), d.shops.tags.matches(d.name.as('t'))]));
    expect(set).toContain('?a1 <tag> ?a0_name');
  });

  test('a path that goes on from a named one is refused', () => {
    expect(() => District.select((d) => d.shops.as('x').owner.select((o) => o.name)).toJSON()).toThrow('goes on from it');
    expect(() => District.select((d) => d.patron.as('who').name).toJSON()).toThrow("`p.friends.as('x').select(");
    expect(() => sparql(District.select((d) => [d.shops.where((s) => s.at.gt(1)).owner.as('x'), d.patron.as('x')]))).toThrow(
      'filtered or paginated relation',
    );
  });

  test('a store that does not declare the feature is not asked', async () => {
    const dataset = new InMemoryDataset();
    await expect(shared().exec(dataset as any)).rejects.toThrow(/sharedNodes/);
  });
});

describe('filters and sizes', () => {
  test('a projected value keeps the name the result reads it under', () => {
    const text = both(
      District.select((d) => ({name: d.name, shops: d.shops.where((s) => s.name.equals(d.name)).select((s) => s.name)})),
    );
    expect(text).toContain('OPTIONAL { ?a0 <name> ?a0_name . }');
    expect(text).toMatch(/^SELECT DISTINCT \?a0 \?a0_name /);
  });

  test('a filtered size counts what the filter keeps', () => {
    const text = both(Person.select((p) => ({n: p.friends.where((f) => f.name.equals('Moa')).size()})));
    expect(text).toContain('COUNT(DISTINCT ?a1)');
    expect(text).toContain('FILTER(?a1_name = "Moa")');
  });

  test('a filtered size keeps the rows without the relation before it', () => {
    const text = both(Person.select((p) => ({n: p.bestFriend.friends.where((f) => f.name.equals('Moa')).size()})));
    expect(text).toMatch(/OPTIONAL \{ \?a0 \S*bestFriend/);
  });

  test('a filtered size through a relation is per row of its select', () => {
    const text = both(
      Person.select((p) => ({name: p.name, n: p.friends.friends.where((f) => f.name.equals('Moa')).size()})),
    );
    expect(text).toMatch(/GROUP BY \?a0 \?a0_name$/);
    const nested = lower(
      Person.select((p) => ({fs: p.friends.select((f) => ({n: f.bestFriend.friends.where((g) => g.name.equals('Moa')).size()}))})) as any,
    ) as IRSelectQuery;
    expect(nested.projection.map((p) => p.scope)).toEqual(['a1']);
    expect(selectToSparql(nested)).toMatch(/GROUP BY \?a0 \?a1\s*$/);
  });

  test('the same relation under its own key and another is two sets', () => {
    for (const names of [['friends', 'buddies'], ['buddies', 'friends']]) {
      const ir = lower(
        Person.select((p) =>
          Object.fromEntries(names.map((n) => [n, p.friends.select((f) => (n === 'friends' ? f.name : f.hobby))])),
        ) as any,
      ) as IRSelectQuery;
      const keys = ir.patterns.map((p: any) => p.resultKey);
      expect(keys).toHaveLength(2);
      expect(new Set(keys)).toEqual(new Set([undefined, 'buddies']));
    }
  });

  test('the owner of a shop can be found by its shop', () => {
    expect(both(Owner.select((o) => ({shops: Shop.match((s) => s.owner.equals(o)).size()})))).toContain('COUNT(DISTINCT ?a1)');
  });
});
