import {afterAll, beforeAll, describe, expect, test} from '@jest/globals';
import {Employee, Person} from '../test-helpers/query-fixtures';
import {getQueryContext, setQueryContext} from '../queries/QueryContext';
import {fromJSON} from '../queries/fromJSON';
import {lower} from '../queries/lower';
import {lowerMutationJSON} from '../queries/lowerMutationJSON';
import {selectToSparql} from '../sparql/irToAlgebra';

/**
 * What is read of a query context is the context's own, or is refused; never the selected node's
 * (report 126).
 */
const P = Person as any;
const wire = (q: {toJSON(): unknown}) => JSON.parse(JSON.stringify(q)) as any;
const sparql = (q: unknown) => selectToSparql(lower(q as any) as any);
const user = () => getQueryContext('user') as any;
const names = () => P.select((p: any) => p.name);

beforeAll(() => setQueryContext('user', {id: 'linked://tmp/entities/p3'}, Person as any));
afterAll(() => setQueryContext('user', undefined as any));

describe('a property of a query context, selected as a field', () => {
  test('reads the context, not the selected node', () => {
    const q = P.select((p: any) => ({mine: p.name, theirs: user().name}));
    expect(wire(q).fields).toEqual([
      {name: {customKey: 'mine'}},
      {value: {'@ctx': 'user', '@path': 'name'}, customKey: 'theirs'},
    ]);
    expect(sparql(q)).toContain('<linked://tmp/entities/p3> <https://example.org/props/name>');
    const back = fromJSON(wire(q)) as any;
    expect(wire(back)).toEqual(wire(q));
    expect(sparql(back)).toBe(sparql(q));
  });

  test('also in a sub-select, where it belongs to the member', () => {
    const q = P.select((p: any) => p.friends.select(() => ({theirs: user().name})));
    expect(wire(q).fields).toEqual([{friends: [{value: {'@ctx': 'user', '@path': 'name'}, customKey: 'theirs'}]}]);
  });

  test('is refused when it has several values', () => {
    expect(() => wire(P.select(() => user().friends))).toThrow(/context/i);
    expect(() => wire(P.select(() => user().friends.select((f: any) => f.name)))).toThrow(/context/i);
    // One value each: a path of single values, and a count.
    const q = P.select(() => ({best: user().bestFriend.name, many: user().friends.size()}));
    expect(wire(q).fields).toEqual([
      {value: {'@ctx': 'user', '@path': 'bestFriend.name'}, customKey: 'best'},
      {value: ['count', {'@ctx': 'user', '@path': 'friends'}], customKey: 'many'},
    ]);
  });
});

describe('a nested path of a query context', () => {
  test('is written in a condition and in a computed value, and read back', () => {
    const path = {'@ctx': 'user', '@path': 'bestFriend.name'};
    const where = names().where((p: any) => p.name.equals(user().bestFriend.name));
    const field = P.select((p: any) => ({same: p.name.equals(user().bestFriend.name)}));
    expect(wire(where).where).toEqual({name: path});
    expect(wire(field).fields).toEqual([{value: ['=', {'@path': 'name'}, path], customKey: 'same'}]);
    for (const q of [where, field]) {
      expect(wire(fromJSON(wire(q)) as any)).toEqual(wire(q));
      expect(sparql(fromJSON(wire(q)))).toBe(sparql(q));
      expect(sparql(q)).toContain('<linked://tmp/entities/p3> <https://example.org/props/bestFriend>');
    }
  });

  test('one property still reads as before', () => {
    expect(wire(names().where((p: any) => p.name.equals(user().name))).where).toEqual({
      name: {'@ctx': 'user', '@path': 'name'},
    });
  });

  test('a cast context is still the context', () => {
    const q = names().where((p: any) => p.name.equals(user().as(Employee).name));
    expect(JSON.stringify(wire(q).where)).toContain('"@ctx":"user"');
  });

  test('is refused as the target of a query', () => {
    expect(() => names().for(user().bestFriend)).toThrow(/context/i);
    expect(() => P.update({name: 'x'}).for(user().bestFriend)).toThrow(/context/i);
    expect(() => wire(P.delete(user().bestFriend))).toThrow(/context/i);
  });

  test('is refused in an envelope as the target of a query, for a context and for a node', () => {
    const update = wire(P.update({name: 'x'}).for(user()));
    const remove = wire(P.delete(user()));
    for (const start of [{'@ctx': 'user'}, {'@id': 'linked://tmp/entities/p3'}]) {
      const target = {...start, '@path': 'bestFriend'};
      const envelopes = [
        {...wire(names().for(user())), subject: target}, {...wire(names().forAll([user()])), subjects: [target]},
        {...wire(names().for(user()).toCount()), subject: target}, {...wire(names().for(user())._toAsk()), subject: target},
        {...update, targetId: target}, {...remove, ids: [target]},
      ];
      for (const envelope of envelopes) expect(() => fromJSON(envelope)).toThrow(/Invalid/);
      for (const envelope of envelopes.slice(4)) expect(() => lowerMutationJSON(envelope as any)).toThrow(/Invalid/);
    }
  });
});
