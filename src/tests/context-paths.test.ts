import {afterAll, beforeAll, describe, expect, test} from '@jest/globals';
import {Employee, Person} from '../test-helpers/query-fixtures';
import {getQueryContext, setQueryContext} from '../queries/QueryContext';
import {fromJSON} from '../queries/fromJSON';
import {lower} from '../queries/lower';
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

  test('is refused when it has several values, or is a path', () => {
    expect(() => wire(P.select(() => user().friends))).toThrow(/context/i);
    expect(() => wire(P.select(() => user().bestFriend.name))).toThrow(/context/i);
    expect(() => wire(P.select(() => user().friends.select((f: any) => f.name)))).toThrow(/context/i);
    expect(() => wire(P.select(() => user().friends.size()))).toThrow(/context/i);
  });
});

describe('a nested path of a query context', () => {
  test('is refused in a condition and in a computed value', () => {
    expect(() => wire(names().where((p: any) => p.name.equals(user().bestFriend.name)))).toThrow(/context/i);
    expect(() => wire(P.select((p: any) => ({same: p.name.equals(user().bestFriend.name)})))).toThrow(/context/i);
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

  test('is refused in an envelope that names more than one property', () => {
    const envelope = wire(names().where((p: any) => p.name.equals(user().name)));
    envelope.where.name['@path'] = 'bestFriend.name';
    expect(() => lower(fromJSON(envelope) as any)).toThrow(/context/i);
  });
});
