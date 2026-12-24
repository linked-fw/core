import {describe, expect, test} from '@jest/globals';
import {Dog, Employee, Person} from '../test-helpers/query-fixtures';
import {DeleteBuilder} from '../queries/DeleteBuilder';
import {getQueryContext, setQueryContext} from '../queries/QueryContext';

/**
 * The callback of a quantifier, inline filter or sub-select reads the member only. A path of an
 * outer node used to be written as a path of the member: a delete with
 * `p.friends.some((f) => f.name.equals(p.name))` matched every person with a named friend
 * (report 126, finding 15).
 */
const P = Person as any;
const wire = (q: {toJSON(): unknown}) => JSON.parse(JSON.stringify(q)) as any;
const where = (condition: (p: any) => unknown) => wire(P.select((p: any) => p.name).where(condition)).where;
const outer = /uses ".+" of an outer node/;

describe('a path of an outer node is refused', () => {
  test.each<[string, (p: any) => unknown]>([
    ['in some', (p) => p.friends.some((f: any) => f.name.equals(p.name))],
    ['in every', (p) => p.friends.every((f: any) => f.name.equals(p.bestFriend.name))],
    ['in none, as the whole condition', (p) => p.friends.none(() => p.name.equals('Moa'))],
    ['combined with a member condition', (p) => p.friends.some((f: any) => f.name.equals('Moa').and(p.hobby.equals('Chess')))],
    ['as an expression made outside', (p) => {
      const upper = p.name.ucase();
      return p.friends.some((f: any) => f.name.equals(upper));
    }],
    ['as the outer node itself', (p) => p.friends.some((f: any) => f.str().equals(p.str()))],
    ['through a cast of the outer node', (p) => p.friends.some((f: any) => f.name.equals(p.as(Employee).name))],
    ['as a count', (p) => p.friends.some((f: any) => f.friends.size().equals(p.friends.size()))],
    ['as a quantifier', (p) => p.friends.some(() => p.friends.some((g: any) => g.name.equals('Moa')))],
    ['chained to a quantifier', (p) => p.friends.some((f: any) => f.friends.some((g: any) => g.name.equals('X')).or(p.name.equals('Y')))],
    ['two levels up', (p) => p.friends.some((f: any) => f.friends.some((g: any) => g.name.equals(p.name)))],
    ['one level up', (p) => p.friends.some((f: any) => f.friends.some((g: any) => g.name.equals(f.name)))],
    ['as an expression instead of a callback', (p) => p.friends.some(p.name.equals('Moa'))],
  ])('%s', (_name, condition) => {
    expect(() => where(condition)).toThrow(outer);
  });

  test('on a delete, before anything is sent', () => {
    expect(() => wire(DeleteBuilder.from(Person).where((p: any) => p.friends.some((f: any) => f.name.equals(p.name))))).toThrow(outer);
  });

  test('in an inline filter, on a relation and on a literal', () => {
    expect(() => wire(P.select((p: any) => p.friends.where((f: any) => f.name.equals(p.name)).name))).toThrow(outer);
    expect(() => wire(P.select((p: any) => p.hobby.where((h: any) => h.equals(p.name))))).toThrow(outer);
  });

  test('as a field of a sub-select', () => {
    for (const fields of [
      (_f: any, p: any) => [p.name],
      (f: any, p: any) => ({n: f.name, outer: p.friends.size()}),
      (_f: any, p: any) => p.bestFriend.select((b: any) => b.name),
      (f: any, p: any) => ({x: f.name.concat(p.name)}),
    ]) {
      expect(() => wire(P.select((p: any) => p.friends.select((f: any) => fields(f, p))))).toThrow(outer);
    }
  });
});

test('in a prebuilt condition too, at any depth', () => {
  const nested = (condition: (p: any, f: any) => unknown) => () => where((p) => p.friends.some((f: any) => condition(p, f)));
  expect(nested((p, f) => f.friends.some(p.name.equals('Moa')))).toThrow(outer);
  expect(nested((p, f) => f.friends.none(p.friends.some((g: any) => g.name.equals('Moa'))))).toThrow(outer);
  expect(nested((p, f) => f.friends.some((g: any) => g.friends.some(p.name.equals('Moa'))))).toThrow(outer);
  expect(nested((_p, f) => f.friends.some(f.name.equals('Moa')))).toThrow(outer);
  // A failed callback leaves nothing behind for the next query.
  expect(where((p) => p.friends.some((f: any) => f.name.equals('Moa')))).toEqual({'friends.some': {name: 'Moa'}});
});

describe('what the member callback may still use', () => {
  test('its own paths, casts and nested quantifiers', () => {
    expect(where((p) => p.friends.some((f: any) => f.name.equals(f.hobby)))).toEqual({
      'friends.some': {name: {'@path': 'hobby'}},
    });
    expect(where((p) => p.friends.some((f: any) => f.as(Employee).name.equals(f.hobby)))).toBeDefined();
    expect(where((p) => p.pets.as(Dog).some((d: any) => d.guardDogLevel.gt(2)))).toEqual({
      'pets.as(Dog).some': {guardDogLevel: {'>': 2}},
    });
    expect(where((p) => p.friends.some((f: any) => f.friends.some((g: any) => g.name.equals('X')).and(f.name.equals('Y')))))
      .toEqual({'friends.some': {and: [{'friends.some': {name: 'X'}}, {name: 'Y'}]}});
  });

  test('the query context, and the outer node beside the quantifier', () => {
    setQueryContext('outerPathUser', {id: 'urn:u'}, Person);
    const user = getQueryContext('outerPathUser') as any;
    expect(where((p) => p.friends.some((f: any) => f.name.equals(user.name)))).toBeDefined();
    expect(where((p) => p.friends.some((f: any) => f.equals(user)).and(p.name.equals('Moa')))).toBeDefined();
  });
});
