import {beforeEach, describe, expect, test} from '@jest/globals';
import {literal, namedNode, quad} from 'oxigraph';
import {Expr} from '../expressions/Expr';
import {graphs} from '../ontologies/graphs';
import {fromJSON} from '../queries/fromJSON';
import {lower} from '../queries/lower';
import {literalProperty, objectProperty} from '../shapes/SHACL';
import {Shape} from '../shapes/Shape';
import {selectToSparql} from '../sparql/irToAlgebra';
import {OxigraphStore, type Value} from '../test-helpers/OxigraphStore';
import {linkedPackage} from '../utils/Package';
import {setShapeGraphs} from '../utils/graphRouting';

/**
 * What an aggregate of a grouped select gives when members have no value, or several:
 * `min`, `max`, `sum` and `avg` are over the values there are, and `null` when there are none; a count
 * is of distinct values, and 0 then. No aggregate changes another. Live: select-group-by.test.ts.
 */
const {linkedShape} = linkedPackage('group-values-missing-test');
const X = 'https://example.org/group-values/';

@linkedShape
class Team extends Shape {
  static targetClass = {id: `${X}Team`};
  @literalProperty({path: {id: `${X}points`}, maxCount: 1}) get points(): number { return 0; }
}
@linkedShape
class Player extends Shape {
  static targetClass = {id: `${X}Player`};
  @literalProperty({path: {id: `${X}level`}, maxCount: 1}) get level(): string { return ''; }
  @literalProperty({path: {id: `${X}score`}, maxCount: 1}) get score(): number { return 0; }
  @literalProperty({path: {id: `${X}mark`}}) get marks(): number[] { return []; }
  @objectProperty({path: {id: `${X}team`}, shape: Team}) get teams(): Team[] { return []; }
}
const P = Player as any;
const id = (name: string) => ({id: `${X}${name}`});

const DATA: [string, string, Record<string, Value | number[]>][] = [
  ['ann', 'Player', {level: 'gold', score: 7, mark: [1, 5], team: [id('red'), id('blue')]}],
  ['cas', 'Player', {level: 'gold', mark: [9]}],
  ['dee', 'Player', {level: 'gold', score: 3, team: [id('red')]}],
  ['eve', 'Player', {level: 'tin', team: [id('grey')]}],
  ['fay', 'Player', {score: 4}],
  ['red', 'Team', {points: 10}],
  ['blue', 'Team', {points: 20}],
  ['grey', 'Team', {}],
];
const XSD = 'http://www.w3.org/2001/XMLSchema#';
const fill = (store: OxigraphStore, graphOf?: Record<string, string>): OxigraphStore => {
  for (const [name, type, values] of DATA) {
    const add = (property: string, object: ReturnType<typeof namedNode> | ReturnType<typeof literal>) =>
      store.store.add(graphOf ? quad(namedNode(id(name).id), namedNode(property), object, namedNode(graphOf[type]))
        : quad(namedNode(id(name).id), namedNode(property), object));
    add('http://www.w3.org/1999/02/22-rdf-syntax-ns#type', namedNode(id(type).id));
    for (const [property, value] of Object.entries(values)) {
      for (const one of [value].flat() as (string | number | {id: string})[]) {
        add(id(property).id, typeof one === 'object' ? namedNode(one.id)
          : typeof one === 'number' ? literal(String(one), namedNode(`${XSD}integer`)) : literal(one));
      }
    }
  }
  return store;
};

let store: OxigraphStore;
beforeEach(() => { store = fill(new OxigraphStore()); });
const byLevel = async (query: any, from = store) =>
  Object.fromEntries((await from.readQuery(query) as any[]).map(({level, ...rest}) => [String(level), rest]));
/** `query` with `sum` and `avg`, which an envelope can hold and the DSL has no method for, in place of `max` and `min`. */
const summed = (query: any) => fromJSON(JSON.parse(
  JSON.stringify(query).split('["max"').join('["sum"').split('["min"').join('["avg"')
    .replace(/"requires":\[[^\]]*\]/, '"requires":["groupBy"]')));

const fields = {
  own: (p: any) => ({level: p.level, n: Expr.count(), hi: p.score.max(), lo: p.score.min()}),
  several: (p: any) => ({level: p.level, hi: p.marks.max(), marks: p.marks.size(), n: Expr.count(), lo: p.marks.min(), top: p.score.max()}),
  relation: (p: any) => ({level: p.level, hi: p.teams.points.max(), lo: p.teams.points.min(), teams: p.teams.size(), n: Expr.count(), top: p.score.max()}),
};
const grouped = (select: (p: any) => object) => P.select(select).groupBy('level');

describe('a group with members without the value', () => {
  test('min and max of a property', async () => {
    expect(await byLevel(grouped(fields.own))).toEqual({
      gold: {n: 3, hi: 7, lo: 3}, tin: {n: 1, hi: null, lo: null}, null: {n: 1, hi: 4, lo: 4},
    });
  });

  test('min and max of a property with several values, beside counts and another aggregate', async () => {
    expect(await byLevel(grouped(fields.several))).toEqual({
      gold: {hi: 9, marks: 3, n: 3, lo: 1, top: 7},
      tin: {hi: null, marks: 0, n: 1, lo: null, top: null},
      null: {hi: null, marks: 0, n: 1, lo: null, top: 4},
    });
  });

  test('min and max of a path over a relation', async () => {
    expect(await byLevel(grouped(fields.relation))).toEqual({
      gold: {hi: 20, lo: 10, teams: 2, n: 3, top: 7},
      tin: {hi: null, lo: null, teams: 1, n: 1, top: null},
      null: {hi: null, lo: null, teams: 0, n: 1, top: 4},
    });
  });

  test('sum and avg of an envelope: each value once for a member and its path, null without any', async () => {
    expect(await byLevel(summed(grouped(fields.own)))).toEqual({
      gold: {n: 3, hi: 10, lo: 5}, tin: {n: 1, hi: null, lo: null}, null: {n: 1, hi: 4, lo: 4},
    });
    expect(await byLevel(summed(grouped(fields.several)))).toMatchObject({gold: {hi: 15, lo: 5, marks: 3, n: 3, top: 10}});
    // Ann and Dee are both in the red team, so its points are in the sum twice.
    expect(await byLevel(summed(grouped(fields.relation)))).toMatchObject({gold: {hi: 40, teams: 2, n: 3, top: 10}, tin: {hi: null}});
  });

  test('having, and its negation, compare the value the field shows', async () => {
    const having = async (condition: (hi: any) => any) =>
      Object.keys(await byLevel(grouped(fields.own).having('hi', condition))).sort();
    expect(await having((hi) => hi.gt(5))).toEqual(['gold']);
    expect(await having((hi) => hi.gt(5).not())).toEqual(['null', 'tin']);
    expect(Object.keys(await byLevel(grouped(fields.own).having('hi', (hi: any) => hi.gt(3)).having('n', (n: any) => n.gt(1))))).toEqual(['gold']);
  });

  test('sorting and paging by the aggregate, the group without one last', async () => {
    const levels = async (query: any) => (await store.readQuery(query) as any[]).map((row) => row.level);
    expect(await levels(grouped(fields.own).orderBy('hi', 'DESC'))).toEqual(['gold', null, 'tin']);
    expect(await levels(grouped(fields.own).orderBy('hi', 'ASC'))).toEqual([null, 'gold', 'tin']);
    expect(await levels(grouped(fields.own).orderBy('hi', 'DESC').limit(1).offset(1))).toEqual([null]);
  });

  test('a relation as the key, beside a path through it', async () => {
    const rows = await store.readQuery(P.select((p: any) => ({team: p.teams, points: p.teams.points.max(), top: p.score.max(), n: Expr.count()})).groupBy('team')) as any[];
    expect(Object.fromEntries(rows.map(({team, ...rest}) => [team?.id.replace(X, ''), rest]))).toEqual({
      red: {points: 10, top: 7, n: 2}, blue: {points: 20, top: 7, n: 1}, grey: {points: null, top: null, n: 1}, undefined: {points: null, top: 4, n: 2},
    });
  });

  test('a key of no value is no key, whatever node a real key is', async () => {
    store.store.add(quad(namedNode(id('fay').id), namedNode(id('team').id), namedNode('urn:linked:no-key')));
    store.store.add(quad(namedNode(id('gus').id), namedNode('http://www.w3.org/1999/02/22-rdf-syntax-ns#type'), namedNode(id('Player').id)));
    store.store.add(quad(namedNode(id('gus').id), namedNode(id('score').id), literal('9', namedNode(`${XSD}integer`))));
    store.store.add(quad(namedNode(id('hal').id), namedNode('http://www.w3.org/1999/02/22-rdf-syntax-ns#type'), namedNode(id('Player').id)));
    store.store.add(quad(namedNode(id('hal').id), namedNode(id('level').id), literal('')));
    const teams = await store.readQuery(P.select((p: any) => ({team: p.teams, top: p.score.max()})).groupBy('team')) as any[];
    expect(teams.find((row) => row.team?.id === 'urn:linked:no-key').top).toBe(4);
    expect(teams.find((row) => row.team === null).top).toBe(9);
    // An empty text is a key too.
    expect(await byLevel(grouped((p) => ({level: p.level, top: p.score.max()})))).toMatchObject({'': {top: null}, null: {top: 9}});
  });

  test('on a store with shape graphs', async () => {
    const [players, teams] = [`${X}graph/players`, `${X}graph/teams`];
    const routed = new OxigraphStore({mapGraphName: (iri: string) => (iri === graphs.default ? 'urn:x-arq:DefaultGraph' : null)} as any);
    setShapeGraphs(routed, {[Player.shape.id]: players, [Team.shape.id]: teams});
    fill(routed, {Player: players, Team: teams});
    for (const select of Object.values(fields)) {
      expect(await byLevel(grouped(select), routed)).toEqual(await byLevel(grouped(select)));
      expect(await byLevel(summed(grouped(select)), routed)).toEqual(await byLevel(summed(grouped(select))));
    }
  });

  test('a grouped select that only counts keeps its one GROUP BY', () => {
    const sparql = selectToSparql(lower(grouped((p) => ({level: p.level, n: Expr.count(), marks: p.marks.size()}))) as any);
    expect(sparql.match(/SELECT/g)).toHaveLength(1);
  });
});
