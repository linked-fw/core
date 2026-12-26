/**
 * Queries whose scopes use each other, answered by a real store: paths of the callbacks around one,
 * `Shape.match()`, filters through a relation, filtered sizes and paths that share a node. Every
 * query runs as built and as read back from its DSL-JSON, and both must answer the same.
 */
import {afterAll, beforeAll, expect, test} from '@jest/globals';
import {clearAllData, createTestDataset, executeSparqlQuery, loadTestData} from '../test-helpers/fuseki-test-store';
import {describeFuseki, fusekiLive} from '../test-helpers/fuseki-live';
import {SCOPE_DATA, SCOPE_NS, ScopeDistrict as District, ScopeOwner as Owner, ScopeShop as Shop} from '../test-helpers/scope-fixtures';
import {Person} from '../test-helpers/query-fixtures';
import {lower} from '../queries/lower';
import {QueryBuilder} from '../queries/QueryBuilder';
import type {IRSelectQuery} from '../queries/IntermediateRepresentation';
import {selectToSparql} from '../sparql/irToAlgebra';
import {mapSparqlSelectResult, type SparqlJsonResults} from '../sparql/resultMapping';

beforeAll(async () => {
  if (!fusekiLive) return;
  await createTestDataset();
  await clearAllData();
  await loadTestData(SCOPE_DATA);
}, 30000);
afterAll(async () => {
  if (fusekiLive) await clearAllData();
});

/** Ids without the namespace and rows by id, so an answer reads as data. */
const plain = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(plain).sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, plain(v)]));
  return typeof value === 'string' ? value.replace(SCOPE_NS, '') : value;
};

async function answer(query: {toJSON(): unknown}): Promise<any> {
  const run = async (q: any) => {
    const ir = lower(q) as IRSelectQuery;
    const json = (await executeSparqlQuery(selectToSparql(ir))) as SparqlJsonResults;
    return plain(mapSparqlSelectResult(json, ir));
  };
  const built = await run(query);
  expect(await run(QueryBuilder.fromJSON(JSON.parse(JSON.stringify(query.toJSON()))))).toEqual(built);
  return built;
}

const inside2 = (s: any) => (d: any) => s.at.gte(d.from).and(s.at.lte(d.to));
const inside = (d: any) => (s: any) => s.at.gte(d.from).and(s.at.lte(d.to));

describeFuseki('queries whose scopes use each other', () => {
  test('match selects the nodes that belong to each row, and keeps rows without any', async () => {
    const rows = await answer(
      District.select((d) => ({
        name: d.name,
        found: Shop.match(inside(d)).select((s) => ({shop: s.name, district: d.name})),
      })),
    );
    expect(rows).toEqual([
      {id: 'empty', name: 'Empty', found: []},
      {id: 'north', name: 'North', found: [{id: 'bakery', shop: 'Bakery', district: 'North'}]},
      {
        id: 'south',
        name: 'South',
        found: [
          {id: 'books', shop: 'Books', district: 'South'},
          {id: 'cheese', shop: 'Cheese', district: 'South'},
        ],
      },
    ]);
  });

  test('match counts, per row and per condition', async () => {
    const rows = await answer(
      District.select((d) => ({
        inside: Shop.match(inside(d)).size(),
        after: Shop.match((s) => s.at.gt(d.to)).size(),
      })),
    );
    expect(rows).toEqual([
      {id: 'empty', inside: 0, after: 0},
      {id: 'north', inside: 1, after: 2},
      {id: 'south', inside: 2, after: 0},
    ]);
  });

  test('match filters rows: some, none, every', async () => {
    const shopsIn = await answer(Shop.select((s) => s.name).where((s) => District.match((d) => s.at.gte(d.from).and(s.at.lte(d.to))).some()));
    expect(shopsIn.map((r: any) => r.id)).toEqual(['bakery', 'books', 'cheese']);
    const without = await answer(District.select((d) => d.name).where((d) => Shop.match(inside(d)).none()));
    expect(without.map((r: any) => r.id)).toEqual(['empty']);
    // every shop in the district is Ann's
    const anns = await answer(
      District.select((d) => d.name).where((d) => Shop.match(inside(d)).every((s) => s.owner.name.equals('Ann'))),
    );
    expect(anns.map((r: any) => r.id)).toEqual(['empty', 'north']);
  });

  test('match of one subject, and by the node itself', async () => {
    const one = await answer(
      Owner.select((o) => ({shops: Shop.match((s) => s.owner.equals(o)).select((s) => [s.name])})).for({id: `${SCOPE_NS}ann`}),
    );
    expect(one).toEqual({id: 'ann', shops: [{id: 'bakery', name: 'Bakery'}, {id: 'cheese', name: 'Cheese'}]});
  });

  test('match of one subject, paged', async () => {
    const one = await answer(
      Owner.select((o) => ({
        shops: Shop.match((s) => s.owner.name.equals(o.name)).select((s) => [s.name]).orderBy((s) => s.name, 'DESC').limit(1),
      })).for({id: `${SCOPE_NS}ann`}),
    );
    expect(one).toEqual({id: 'ann', shops: [{id: 'cheese', name: 'Cheese'}]});
  });

  test('a relation filter reads the row, and keeps rows it leaves empty', async () => {
    const rows = await answer(
      District.select((d) => ({
        all: d.shops.size(),
        own: d.shops.where(inside(d)).size(),
      })),
    );
    expect(rows).toEqual([
      {id: 'empty', all: 0, own: 0},
      {id: 'north', all: 2, own: 1},
      {id: 'south', all: 1, own: 1},
    ]);
    const named = await answer(District.select((d) => ({own: d.shops.where(inside(d)).select((s) => [s.name]), all: d.shops})));
    expect(named).toEqual([
      {id: 'empty', own: [], all: []},
      {id: 'north', own: [{id: 'bakery', name: 'Bakery'}], all: [{id: 'bakery'}, {id: 'books'}]},
      {id: 'south', own: [{id: 'cheese', name: 'Cheese'}], all: [{id: 'cheese'}]},
    ]);
  });

  test('a relation filter through another relation keeps rows and members apart', async () => {
    const rows = await answer(
      District.select((d) => d.shops.where((s) => s.owner.name.equals('Ann')).select((s) => [s.name])),
    );
    expect(rows).toEqual([
      {id: 'empty', shops: []},
      {id: 'north', shops: [{id: 'bakery', name: 'Bakery'}]},
      {id: 'south', shops: [{id: 'cheese', name: 'Cheese'}]},
    ]);
  });

  test('a filter two scopes in reads both', async () => {
    // the shops of the district whose owner is not the district's patron, with that owner
    const rows = await answer(
      District.select((d) => ({
        others: d.shops.where((s) => s.owner.name.neq(d.patron.name)).select((s) => ({
          shop: s.name,
          sameOwner: Shop.match((o) => o.owner.equals(s.owner).and(o.at.gt(d.to))).select((o) => [o.name]),
        })),
      })),
    );
    expect(rows).toEqual([
      {id: 'empty', others: []},
      {id: 'north', others: [{id: 'books', shop: 'Books', sameOwner: [{id: 'books', name: 'Books'}]}]},
      {id: 'south', others: [{id: 'cheese', shop: 'Cheese', sameOwner: []}]},
    ]);
  });

  test('a quantifier reads the row, an or keeps members without one of the values', async () => {
    const rows = await answer(District.select((d) => d.name).where((d) => d.shops.some((s) => s.at.gt(d.to))));
    expect(rows.map((r: any) => r.id)).toEqual(['north']);
    const either = await answer(
      Shop.select((s) => s.name).where((s) => Owner.match((o) => o.city.equals(s.name).or(o.name.equals('Bob').and(s.at.gt(14)))).some()),
    );
    expect(either.map((r: any) => r.id)).toEqual(['cheese', 'nowhere']);
  });

  test('an or through a relation keeps the members without it', async () => {
    const rows = await answer(
      District.select((d) => d.name).where((d) =>
        Shop.match((s) => s.owner.name.equals(d.name).or(s.name.equals('North')).and(d.from.lt(20))).some(),
      ),
    );
    expect(rows.map((r: any) => r.id)).toEqual(['north', 'south']);
    const none = await answer(
      District.select((d) => d.name).where((d) => d.shops.some((s) => s.owner.city.equals('North').or(s.at.gt(11)))),
    );
    expect(none.map((r: any) => r.id)).toEqual(['north', 'south']);
  });

  test('a value both shown and read by the filter of a relation is shown', async () => {
    const rows = await answer(
      District.select((d) => ({name: d.name, to: d.to, shops: d.shops.where((s) => s.at.gt(d.to).or(s.name.equals(d.name))).select((s) => [s.name, s.at])})),
    );
    expect(rows).toEqual([
      {id: 'empty', name: 'Empty', to: 60, shops: []},
      {id: 'north', name: 'North', to: 10, shops: [{id: 'books', name: 'Books', at: 12}]},
      {id: 'south', name: 'South', to: 20, shops: []},
    ]);
  });

  test('match in a minus', async () => {
    const rows = await answer(Shop.select((s) => s.name).minus((s) => District.match(inside2(s)).some()));
    expect(rows.map((r: any) => r.id)).toEqual(['nowhere']);
  });

  test('match without a filter keeps the rows when the shape has no nodes', async () => {
    const rows = await answer(District.select(() => ({people: Person.match().select((p) => p.name), n: Person.match().size()})));
    expect(rows.map((r: any) => [r.id, r.people, r.n])).toEqual([['empty', [], 0], ['north', [], 0], ['south', [], 0]]);
  });

  test('a filtered size through a relation is one number per row of its select', async () => {
    const rows = await answer(District.select((d) => ({name: d.name, n: d.shops.staff.where((o) => o.name.isDefined()).size()})));
    expect(rows).toEqual([
      {id: 'empty', name: 'Empty', n: 0},
      {id: 'north', name: 'North', n: 2},
      {id: 'south', name: 'South', n: 0},
    ]);
    const nested = await answer(
      District.select((d) => ({shops: d.shops.select((s) => ({n: s.staff.where((o) => o.name.isDefined()).size()}))})),
    );
    expect(nested).toEqual([
      {id: 'empty', shops: []},
      {id: 'north', shops: [{id: 'bakery', n: 2}, {id: 'books', n: 1}]},
      {id: 'south', shops: [{id: 'cheese', n: 0}]},
    ]);
  });

  test('a filtered set is quantified as filtered', async () => {
    const rows = await answer(
      District.select((d) => d.name).where((d) => d.shops.where((s) => s.at.gt(10)).some((s) => s.owner.name.equals('Bob'))),
    );
    expect(rows.map((r: any) => r.id)).toEqual(['north']);
  });

  test('minus removes by a value the select also reads', async () => {
    const rows = await answer(District.select((d) => d.name).minus((d) => d.name.equals('Empty')));
    expect(rows.map((r: any) => r.id)).toEqual(['north', 'south']);
  });

  test('a computed value of a nested select is on its member, and drops no row', async () => {
    const rows = await answer(District.select((d) => ({shops: d.shops.select((s) => ({length: s.name.strlen(), next: s.at.plus(1)}))})));
    expect(rows).toEqual([
      {id: 'empty', shops: []},
      {id: 'north', shops: [{id: 'bakery', length: 6, next: 4}, {id: 'books', length: 5, next: 13}]},
      {id: 'south', shops: [{id: 'cheese', length: 6, next: 16}]},
    ]);
  });

  test('paths with one name end at the same node', async () => {
    // districts whose patron owns one of their shops
    const nodes = await answer(District.select((d) => [d.name, d.patron.as('who'), d.shops.owner.as('who')]));
    expect(nodes.map((r: any) => [r.id, r.patron.id])).toEqual([['north', 'ann']]);
    // a name shared by a district and the city of its patron
    const values = await answer(District.select((d) => ({name: d.name.as('n'), city: d.patron.city.as('n')})));
    expect(values).toEqual([{id: 'north', name: 'North', patron: {id: 'ann', city: 'North'}}]);
  });

  test('a named relation with a nested select', async () => {
    const rows = await answer(
      District.select((d) => {
        const patron = d.patron.as('who');
        return {patron, shops: d.shops.select((s) => ({name: s.name, owner: s.owner.matches('who')}))};
      }),
    );
    expect(rows).toEqual([{id: 'north', patron: {id: 'ann'}, shops: [{id: 'bakery', name: 'Bakery', owner: {id: 'ann'}}]}]);
  });
});
