import {afterEach, describe, expect, test} from '@jest/globals';
import {Dog, Person} from '../test-helpers/query-fixtures';
import {fromJSON} from '../queries/fromJSON';
import {lower} from '../queries/lower';
import {getQueryContext, setQueryContext, UnresolvedContextError} from '../queries/QueryContext';
import {FieldSet} from '../queries/FieldSet';

/**
 * Every envelope core writes it can read back, with the same meaning (report 126, findings 1, 2,
 * 13, 36, 38, 47 and 57).
 */
const P = Person as any;
const wire = (q: {toJSON(): unknown}) => JSON.parse(JSON.stringify(q)) as any;
const readsBack = (q: any) => {
  const back = fromJSON(wire(q)) as any;
  expect(wire(back)).toEqual(wire(q));
  expect(lower(back)).toEqual(lower(q));
};
const id = (name: string) => ({id: `linked://tmp/entities/${name}`});

describe('a cast in an expression', () => {
  const level = (p: any) => p.firstPet.as(Dog).guardDogLevel;

  test('is written in a computed field', () => {
    const q = P.select((p: any) => ({next: level(p).plus(1)}));
    expect(wire(q).fields).toEqual([{value: ['+', {'@path': 'firstPet.as(Dog).guardDogLevel'}, 1], customKey: 'next'}]);
    readsBack(q);
  });

  test('is written in a computed field of a sub-select, from its own shape', () => {
    const q = P.select((p: any) => p.friends.select((f: any) => ({next: level(f).plus(1)})));
    expect(wire(q).fields[0].friends[0].value).toEqual(['+', {'@path': 'firstPet.as(Dog).guardDogLevel'}, 1]);
    readsBack(q);
  });

  test('is written in a sort key', () => {
    const q = P.select((p: any) => p.name).orderBy((p: any) => level(p).times(2), 'DESC');
    expect(wire(q).sortBy).toEqual([{value: ['*', {'@path': 'firstPet.as(Dog).guardDogLevel'}, 2], direction: 'DESC'}]);
    readsBack(q);
  });

  test('is written in an update value', () => {
    const q = P.update((p: any) => ({hobby: level(p).str()})).for(id('p1'));
    expect(wire(q).data).toEqual({hobby: ['STR', {'@path': 'firstPet.as(Dog).guardDogLevel'}]});
    readsBack(q);
  });
});

describe('a boolean property as a condition', () => {
  const where = (condition: (p: any) => unknown) => P.select((p: any) => p.name).where(condition);
  const real = {'@path': 'isRealPerson'};

  test.each<[string, (p: any) => unknown, unknown]>([
    ['and', (p) => p.isRealPerson.and(p.name.equals('Moa')), ['and', real, ['=', {'@path': 'name'}, 'Moa']]],
    ['or', (p) => p.name.equals('Moa').or(p.isRealPerson.not()), {or: [{name: 'Moa'}, ['not', real]]}],
    ['not', (p) => p.isRealPerson.not(), ['not', real]],
    ['in an and with a path condition', (p) => p.name.equals('Moa').and(p.isRealPerson.not()), {and: [{name: 'Moa'}, ['not', real]]}],
    ['in a quantifier', (p) => p.friends.some((f: any) => f.isRealPerson.and(f.name.equals('Moa'))),
      {'friends.some': ['and', real, ['=', {'@path': 'name'}, 'Moa']]}],
    ['beside a quantifier', (p) => p.friends.some((f: any) => f.name.equals('Moa')).and(p.isRealPerson.not()),
      {and: [{'friends.some': {name: 'Moa'}}, ['not', real]]}],
  ])('%s', (_name, condition, expected) => {
    expect(wire(where(condition)).where).toEqual(expected);
    readsBack(where(condition));
  });

  test('alone, after a negation is taken back', () => {
    const q = where((p) => p.friends.some((f: any) => f.name.equals('Moa')).and(p.isRealPerson.not()).not());
    expect(wire(q).where).toEqual({or: [{'friends.none': {name: 'Moa'}}, ['and', real]]});
    expect(wire(fromJSON(wire(q)) as any)).toEqual(wire(q));
    expect(() => lower(fromJSON(wire(q)) as any)).not.toThrow();
  });
});

describe('.for(null), then another target', () => {
  const nobody = () => P.select((p: any) => p.name).for(null);

  test.each<[string, (q: any) => any, Record<string, unknown>]>([
    ['.for(id)', (q) => q.for(id('p1')), {subject: id('p1').id, one: true}],
    ['.forAll(ids)', (q) => q.forAll([id('p1'), id('p2')]), {subjects: [id('p1').id, id('p2').id]}],
    ['.forAll()', (q) => q.forAll(), {}],
  ])('%s reads the later target', (_name, retarget, expected) => {
    const {v, shape, fields, ...rest} = wire(retarget(nobody()));
    expect(rest).toEqual(expected);
    readsBack(retarget(nobody()));
  });

  test('an older envelope with both still reads nobody', async () => {
    const {v, shape} = wire(nobody());
    for (const target of [{subject: id('p1').id}, {subjects: [id('p1').id]}]) {
      const q = fromJSON({v, shape, fields: ['name'], one: true, nullSubject: true, ...target} as any) as any;
      expect(await q.exec({readQuery: () => { throw new Error('asked'); }})).toBeNull();
    }
  });
});

describe('a context without a value among ids', () => {
  afterEach(() => setQueryContext('readsBackUser', null as any));

  test('in forAll: the read is not ready, and the JSON has the reference', async () => {
    const q = P.select((p: any) => p.name).forAll([getQueryContext('readsBackUser'), id('p2')]);
    const subjects = [{'@ctx': 'readsBackUser'}, id('p2').id];
    expect(wire(q).subjects).toEqual(subjects);
    expect(() => lower(q)).toThrow(UnresolvedContextError);
    expect(await q.exec({readQuery: async (query: any) => lower(query)})).toBeNull();
    setQueryContext('readsBackUser', id('u'), Person);
    expect(wire(q).subjects).toEqual(subjects);
    expect((lower(q) as any).subjectIds).toEqual([id('u').id, id('p2').id]);
  });

  test('in {remove}: the write fails, instead of removing null', () => {
    const q = P.update({friends: {remove: [getQueryContext('readsBackUser')]}}).for(id('p1'));
    expect(() => lower(q)).toThrow(UnresolvedContextError);
    setQueryContext('readsBackUser', id('u'), Person);
    expect(wire(q).data).toEqual({friends: {'@remove': [{'@ctx': 'readsBackUser'}]}});
    expect(JSON.stringify(lower(q))).toContain(id('u').id);
  });
});

describe('limit and offset', () => {
  const q = () => P.select((p: any) => p.name);

  test.each([-1, 1.5, NaN, Infinity, '5', null])('%p is refused, on the select, a sub-select and an envelope', (n: any) => {
    const message = /(limit|offset) must be an integer of 0 or more/;
    expect(() => q().limit(n)).toThrow(message);
    expect(() => q().offset(n)).toThrow(message);
    expect(() => wire(P.select((p: any) => p.friends.select((f: any) => f.name).limit(n)))).toThrow(message);
    expect(() => wire(P.select((p: any) => p.friends.select((f: any) => f.name).offset(n)))).toThrow(message);
    expect(() => fromJSON({...wire(q()), limit: n} as any)).toThrow(message);
    expect(() => FieldSet.fromJSON({shape: Person.shape.id, fields: [{friends: {limit: n, fields: ['name']}}]} as any)).toThrow(message);
  });

  test('0 and a later undefined are kept as they were', () => {
    expect(wire(q().limit(0).offset(0))).toMatchObject({limit: 0, offset: 0});
    expect(wire(q().limit(3).limit(undefined))).not.toHaveProperty('limit');
  });
});
