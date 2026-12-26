import {beforeEach, describe, expect, test} from '@jest/globals';
import {Person, tmpEntityBase} from '../test-helpers/query-fixtures';
import {OxigraphStore} from '../test-helpers/OxigraphStore';
import {Expr} from '../expressions/Expr';
import {fromJSON} from '../queries/fromJSON';

/**
 * A path of the query as an argument of an `Expr` function or of a condition's `and` and `or` is read
 * of the query's own node. It was read of every node that had the property.
 */
const P = Person as any;
const id = (name: string) => `${tmpEntityBase}${name}`;
const prop = (name: string) => `https://example.org/props/${name}`;
let store: OxigraphStore;
beforeEach(() => {
  store = new OxigraphStore();
  const add = (name: string, values: object) => store.add(id(name), P.targetClass.id, Object.fromEntries(
    Object.entries({name, ...values}).map(([k, v]) => [prop(k), v])) as any);
  add('a', {hobby: 'chess', isRealPerson: true, hasFriend: {id: id('b')}, bestFriend: {id: id('b')}});
  add('b', {isRealPerson: false, hasFriend: {id: id('a')}});
});
const byName = async (query: any) => Object.fromEntries((await query.exec(store)).map((row: any) => [row.id.replace(tmpEntityBase, ''), row.k ?? null]));

describe('a path as an argument', () => {
  test.each<[string, (p: any) => unknown, object]>([
    ['Expr.concat', (p) => Expr.concat(p.name, p.hobby), {a: 'achess', b: null}],
    ['Expr.firstDefined', (p) => Expr.firstDefined(p.hobby, p.name), {a: 'chess', b: 'b'}],
    ['Expr.ifThen', (p) => Expr.ifThen(p.isRealPerson, p.hobby, p.name), {a: 'chess', b: 'b'}],
    ['Expr.ifThen of a linked node', (p) => Expr.ifThen(p.name.equals('a'), p.bestFriend.name, p.name), {a: 'b', b: 'b'}],
    ['a method of a computed value', (p) => p.name.ucase().concat(p.hobby), {a: 'Achess', b: null}],
  ])('%s', async (_name, value, expected) => {
    const query = P.select((p: any) => ({k: value(p)}));
    expect(await byName(query)).toEqual(expected);
    expect(await byName(fromJSON(JSON.parse(JSON.stringify(query))))).toEqual(expected);
  });

  test.each<[string, (p: any) => unknown, string[]]>([
    ['Expr.not', (p) => Expr.not(p.isRealPerson), ['b']],
    ['and after a quantifier', (p) => p.friends.some((f: any) => f.name.neq('x')).and(p.isRealPerson), ['a']],
    ['or after a quantifier', (p) => p.friends.some((f: any) => f.name.equals('x')).or(p.isRealPerson), ['a']],
  ])('%s', async (_name, condition, expected) => {
    expect(Object.keys(await byName(P.select((p: any) => p.name).where(condition)))).toEqual(expected);
  });

  test('an update computed from one writes the values of its own node', async () => {
    await P.update((p: any) => ({name: Expr.concat(p.name, p.hobby)})).for({id: id('a')}).exec(store);
    await P.update((p: any) => ({name: Expr.firstDefined(p.hobby, p.name)})).for({id: id('b')}).exec(store);
    expect((await P.select((p: any) => p.name).exec(store)).map((row: any) => row.name).sort()).toEqual(['achess', 'b']);
  });
});
