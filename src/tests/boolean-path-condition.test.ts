import {beforeEach, describe, expect, test} from '@jest/globals';
import {Employee, Person, tmpEntityBase} from '../test-helpers/query-fixtures';
import {OxigraphStore} from '../test-helpers/OxigraphStore';
import {Expr} from '../expressions/Expr';
import {fromJSON} from '../queries/fromJSON';
import {ShapeCatalog} from '../utils/ShapeCatalog';
import {withShapeCatalog} from '../utils/ShapeClass';
import {setQueryContext, getQueryContext} from '../queries/QueryContext';

/**
 * A boolean property is a condition wherever one stands: alone, in `and`, `or` and `not`, and in a
 * quantifier. A relation, a node and a property with another datatype are refused, in the DSL and in an
 * envelope; a literal property that states no datatype is taken as a part, and refused alone. A missing value is not true.
 */
const P = Person as any;
const id = (name: string) => `${tmpEntityBase}${name}`;
const prop = (name: string) => `https://example.org/props/${name}`;
let store: OxigraphStore;
beforeEach(() => {
  store = new OxigraphStore();
  const add = (name: string, values: object) => store.add(id(name), P.targetClass.id, Object.fromEntries(
    Object.entries({name, ...values}).map(([k, v]) => [prop(k), v])) as any);
  add('yes', {isRealPerson: true, hasFriend: {id: id('no')}});
  add('no', {isRealPerson: false, hasFriend: {id: id('yes')}, bestFriend: {id: id('yes')}});
  add('none', {});
});
const where = (condition: (p: any) => unknown) => P.select((p: any) => p.name).where(condition);
const names = async (query: any) => (await query.exec(store)).map((row: any) => row.name).sort();
const wire = (query: any) => JSON.parse(JSON.stringify(query));
const REAL = {'@path': 'isRealPerson'};
const named = (p: any) => p.name.neq('x');

describe('a boolean property', () => {
  test.each<[string, (p: any) => unknown, unknown, string[]]>([
    ['alone', (p) => p.isRealPerson, ['and', REAL], ['yes']],
    ['not', (p) => p.isRealPerson.not(), ['not', REAL], ['no', 'none']],
    ['second in and', (p) => named(p).and(p.isRealPerson), ['and', ['!=', {'@path': 'name'}, 'x'], REAL], ['yes']],
    ['second in or', (p) => p.name.equals('none').or(p.isRealPerson), ['or', ['=', {'@path': 'name'}, 'none'], REAL], ['none', 'yes']],
    ['an and with it, not', (p) => named(p).and(p.isRealPerson).not(), {not: ['and', ['!=', {'@path': 'name'}, 'x'], REAL]}, ['no', 'none']],
    ['of a linked node', (p) => named(p).and(p.bestFriend.isRealPerson), ['and', ['!=', {'@path': 'name'}, 'x'], {'@path': 'bestFriend.isRealPerson'}], ['no']],
    ['after a quantifier', (p) => p.friends.some((f: any) => named(f)).and(p.isRealPerson), {and: [{'friends.some': {name: {'!=': 'x'}}}, ['and', REAL]]}, ['yes']],
    ['in some', (p) => p.friends.some((f: any) => f.isRealPerson), {'friends.some': ['and', REAL]}, ['no']],
    ['in every', (p) => p.friends.every((f: any) => f.isRealPerson), {'friends.every': ['and', REAL]}, ['no', 'none']],
    ['in none', (p) => p.friends.none((f: any) => f.isRealPerson), {'friends.none': ['and', REAL]}, ['none', 'yes']],
  ])('%s', async (_name, condition, expected, rows) => {
    expect(wire(where(condition)).where).toEqual(expected);
    expect(await names(where(condition))).toEqual(rows);
    expect(wire(fromJSON(wire(where(condition))))).toEqual(wire(where(condition)));
    expect(await names(fromJSON(wire(where(condition))))).toEqual(rows);
  });

  test('has a type as a condition; a relation has none', () => {
    Person.select((p) => p.name).where((p) => p.isRealPerson);
    Person.select((p) => p.name).where((p) => p.name.equals('x').and(p.isRealPerson));
    const refused = () => {
      // @ts-expect-error a relation is no condition
      Person.select((p) => p.name).where((p) => p.name.equals('x').and(p.friends)).toJSON();
      // @ts-expect-error nor is a text alone
      Person.select((p) => p.name).where((p) => p.name);
      // @ts-expect-error nor is a relation alone
      Person.select((p) => p.name).where((p) => p.bestFriend);
    };
    expect(refused).toThrow(/Not a condition: `friends` is a relation/);
  });
});

describe('what is known to be no boolean is refused', () => {
  setQueryContext('bpc', {id: id('yes')}, Person as any);
  const user = () => getQueryContext('bpc') as any;
  test.each<[string, (p: any) => unknown, RegExp]>([
    ['a relation', (p) => named(p).and(p.friends), /`friends` is a relation/],
    ['a relation after a quantifier', (p) => p.friends.some(named).or(p.bestFriend), /`bestFriend` is a relation/],
    ['a relation alone', (p) => p.friends, /`friends` is a relation/],
    ['a relation in a quantifier', (p) => p.friends.some((f: any) => f.friends), /`friends` is a relation/],
    ['a property without a datatype, alone', (p) => p.name, /`name` states no datatype/],
    ['one alone in a quantifier', (p) => p.friends.some((f: any) => f.name), /`name` states no datatype/],
    ['one alone in an inline filter', (p) => p.friends.where((f: any) => f.name).some(), /`name` states no datatype/],
    ['a date', (p) => named(p).or(p.birthDate), /`birthDate` has the datatype <.*date/],
    ['the first part', (p) => p.birthDate.and(named(p)), /`birthDate` has the datatype/],
    ['a negation', (p) => p.birthDate.not(), /`birthDate` has the datatype/],
    ['Expr.not', (p) => Expr.not(p.birthDate), /`birthDate` has the datatype/],
    ['a property of a context', (p) => named(p).and(user().birthDate), /`birthDate` has the datatype/],
    ['a node', (p) => named(p).and({id: id('a')}), /a node is none/],
    ['a value', (p) => named(p).and('x'), /"x" is none/],
  ])('%s', (_name, condition, message) => {
    expect(() => where(condition).toJSON()).toThrow(message);
    expect(() => where(condition).toJSON()).toThrow(/^Not a condition: .*a property with the datatype `xsd:boolean`\.$/);
  });

  test.each<[string, unknown, RegExp]>([
    ['and', ['and', ['=', {'@path': 'name'}, 'x'], {'@path': 'friends'}], /`friends` is a relation/],
    ['and of one', ['and', {'@path': 'friends'}], /`friends` is a relation/],
    ['or', {or: [{name: 'x'}, ['and', {'@path': 'bestFriend.birthDate'}]]}, /`birthDate` has the datatype/],
    ['not', ['not', {'@path': 'birthDate'}], /`birthDate` has the datatype/],
    ['in a quantifier', {'friends.some': ['and', {'@path': 'friends'}]}, /`friends` is a relation/],
  ])('in an envelope: %s', (_name, condition, message) => {
    const envelope = {...wire(P.select((p: any) => p.name)), where: condition};
    expect(() => wire(fromJSON(envelope as any))).toThrow(message);
  });
});

describe('a literal property that states no datatype', () => {
  beforeEach(() => {
    for (const [name, hobby] of [['flagged', true], ['unflagged', false]] as const) {
      store.add(id(name), P.targetClass.id, {[prop('name')]: name, [prop('hobby')]: hobby});
    }
  });
  test.each<[string, (p: any) => unknown, string[]]>([
    ['the first part', (p) => p.hobby.and(named(p)), ['flagged']],
    ['the second part', (p) => named(p).and(p.hobby), ['flagged']],
    ['a negation', (p) => p.hobby.not(), ['no', 'none', 'unflagged', 'yes']],
    ['in a negated and', (p) => named(p).and(p.hobby).not(), ['no', 'none', 'unflagged', 'yes']],
    ['a negation taken back', (p) => p.friends.some((f: any) => f.name.equals('x')).and(p.hobby.not()).not(), ['flagged', 'no', 'none', 'unflagged', 'yes']],
  ])('is taken as %s', async (_name, condition, rows) => {
    expect(await names(where(condition))).toEqual(rows);
    expect(await names(fromJSON(wire(where(condition))))).toEqual(rows);
  });
});

describe('a filtered relation with a name and no fields', () => {
  test('answers its nodes under its name', async () => {
    const alone = P.select((p: any) => ({real: p.friends.where((f: any) => f.name.equals('yes'))}));
    for (const query of [alone, fromJSON(wire(alone)) as any]) {
      expect((await query.exec(store)).sort((a: any, b: any) => a.id.localeCompare(b.id))).toEqual([
        {id: id('no'), real: [{id: id('yes')}]}, {id: id('none'), real: []}, {id: id('yes'), real: []},
      ]);
    }
  });
});

describe('a cast', () => {
  const rows = async (query: any) => Object.fromEntries((await query.exec(store)).map((row: any) => [row.id.replace(tmpEntityBase, ''), row.k]));

  test('to the shape a path has already keeps the path', async () => {
    const one = P.select((p: any) => ({k: p.bestFriend.as(Person).name}));
    expect(await rows(one)).toEqual(await rows(P.select((p: any) => ({k: p.bestFriend.name}))));
    expect(await names(where((p) => p.bestFriend.as(Person).name.equals('yes')))).toEqual(['no']);
    expect(await names(where((p) => p.friends.as(Person).some((f: any) => f.name.equals('no'))))).toEqual(['yes']);
    expect(wire(where((p) => p.friends.as(Person).some(named)))).toEqual(wire(where((p) => p.friends.some(named))));
  });

  test('of a match', async () => {
    store.add(id('emp'), (Employee as any).targetClass.id, {[prop('name')]: 'emp'});
    const query = P.select(() => ({k: P.match().friends.as(Employee).name})).for({id: id('yes')});
    expect(wire(query).fields).toEqual([{'match(Person).friends.as(Employee).name': {customKey: 'k'}}]);
    expect(wire(fromJSON(wire(query)))).toEqual(wire(query));
    await query.exec(store);
    const behindASet = where((p) => p.friends.friends.as(Employee).some(named));
    expect(wire(fromJSON(wire(behindASet)))).toEqual(wire(behindASet));
  });

  test('an unnamed match under a shape catalog still answers after the wait for the store', async () => {
    const M = 'https://example.org/only-in-catalog/';
    const catalog = ShapeCatalog.from([{
      id: `${M}Shop`, label: 'Shop', targetClass: {id: `${M}class/Shop`}, extends: undefined,
      propertyShapes: [{id: `${M}Shop/title`, label: 'title', path: {id: `${M}title`}, maxCount: 1}],
    }] as any);
    store.add(`${M}s1`, `${M}class/Shop`, {[`${M}title`]: 'One'});
    const query = withShapeCatalog(catalog, () => fromJSON({
      v: '1.11', shape: `${M}Shop`, fields: ['title', {'match(Shop)': ['title']}],
    } as any));
    expect(await (query as any).exec(store)).toEqual([{id: `${M}s1`, title: 'One', 'match(Shop)': [{id: `${M}s1`, title: 'One'}]}]);
  });
});
