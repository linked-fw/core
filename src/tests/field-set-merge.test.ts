import {describe, expect, test} from '@jest/globals';
import {ScopeDistrict as District, ScopeShop as Shop} from '../test-helpers/scope-fixtures';
import {FieldSet} from '../queries/FieldSet';
import {QueryBuilder} from '../queries/QueryBuilder';
import {fromJSON} from '../queries/fromJSON';
import {lower} from '../queries/lower';
import type {IRSelectQuery} from '../queries/IntermediateRepresentation';
import {selectToSparql} from '../sparql/irToAlgebra';

/** The fields of a district; untyped, since a field set is built apart from its query. */
type Fields = (d: any) => unknown;

/** The SPARQL and the result map of a query, checked to survive the wire. */
const written = (query: {toJSON(): unknown}) => {
  const of = (q: unknown) => {
    const ir = lower(q as Parameters<typeof lower>[0]) as unknown as IRSelectQuery;
    return {sparql: selectToSparql(ir), keys: ir.resultMap};
  };
  const text = of(query);
  expect(of(fromJSON(JSON.parse(JSON.stringify(query.toJSON()))))).toEqual(text);
  return text;
};
const merged = (...fields: Fields[]) =>
  written(QueryBuilder.from(District).select(FieldSet.merge(fields.map((f) => FieldSet.for(District, f as never)))));
const added = (first: Fields, ...rest: Fields[]) =>
  written(QueryBuilder.from(District).select(
    rest.reduce((set, f) => set.add([FieldSet.for(District, f as never)]), FieldSet.for(District, first as never)),
  ));
const one = (fields: Fields) => written(District.select(fields as never));

describe.each([['merge', merged], ['add', added]])('FieldSet %s keeps fields of one path that differ', (_, combined) => {
  test('computed values', () => {
    expect(combined((d) => ({a: d.from.plus(1)}), (d) => ({b: d.to.plus(1)}))).toEqual(
      one((d) => ({a: d.from.plus(1), b: d.to.plus(1)})),
    );
  });

  test('result keys', () => {
    expect(combined((d) => ({x: d.name}), (d) => ({y: d.name}))).toEqual(one((d) => ({x: d.name, y: d.name})));
  });

  test('filters', () => {
    const late = (d: any) => d.shops.where((s) => s.at.gt(10)).select((s) => [s.name]);
    const early = (d: any) => d.shops.where((s) => s.at.lt(10)).select((s) => [s.name]);
    expect(combined((d) => ({x: late(d)}), (d) => ({y: early(d)}))).toEqual(one((d) => ({x: late(d), y: early(d)})));
  });

  test('matched shapes', () => {
    const inside = (d: any) => Shop.match((s) => s.at.gt(d.from)).select((s) => [s.name]);
    const outside = (d: any) => Shop.match((s) => s.at.lt(d.from)).select((s) => [s.name]);
    expect(combined((d) => ({x: inside(d)}), (d) => ({y: outside(d)}))).toEqual(
      one((d) => ({x: inside(d), y: outside(d)})),
    );
  });

  test('a count and the relation', () => {
    expect(combined((d) => ({n: d.shops.size()}), (d) => ({shops: d.shops}))).toEqual(
      one((d) => ({n: d.shops.size(), shops: d.shops})),
    );
  });

  test('the nested fields of one relation come together, at every level', () => {
    expect(
      combined(
        (d) => [d.shops.select((s) => [s.name, s.owner.select((o) => [o.name])])],
        (d) => [d.shops.select((s) => [s.name, s.at, s.owner.select((o) => [o.city])])],
        (d) => [d.shops],
      ),
    ).toEqual(one((d) => [d.shops.select((s) => [s.name, s.owner.select((o) => [o.name, o.city]), s.at])]));
  });

  test('a named field keeps its name beside fields without one, nested ones too', () => {
    const {keys} = combined(
      (d) => ({next: d.from.plus(1), title: d.name}),
      (d) => ({last: d.to.plus(1)}),
      (d) => [d.shops.select((s: any) => ({called: s.name}))],
      (d) => [d.shops.select((s: any) => [s.at])],
    );
    expect(keys!.map(({key}) => key.replace(/.*\./, ''))).toEqual(['next', 'title', 'last', 'called', 'at']);
  });

  test('a field both have is kept once', () => {
    const all = (d: any) => ({
      n: d.name,
      late: d.to.plus(1),
      shops: d.shops.where((s) => s.at.gt(d.from)).select((s) => ({n: s.name, after: s.at.minus(d.from)})),
    });
    expect(combined(all, all)).toEqual(one(all));
  });
});

test('merging leaves the merged sets as they were', () => {
  const names = FieldSet.for(District, ((d: any) => [d.shops.select((s) => [s.name])]) as never);
  const before = JSON.stringify(names.toJSON());
  FieldSet.merge([names, FieldSet.for(District, ((d: any) => [d.shops.select((s) => [s.at])]) as never)]);
  expect(JSON.stringify(names.toJSON())).toBe(before);
});
