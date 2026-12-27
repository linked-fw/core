import {describe, expect, test} from '@jest/globals';
import {fromJSON} from '../queries/fromJSON';
import {lowerMutationJSON} from '../queries/lowerMutationJSON';
import {CreateBuilder} from '../queries/CreateBuilder';
import {DeleteBuilder} from '../queries/DeleteBuilder';
import {UpdateBuilder} from '../queries/UpdateBuilder';
import {Person} from '../test-helpers/query-fixtures';

const P = Person as any;
const a = {id: 'http://example.org/rlt/a'};
const b = {id: 'http://example.org/rlt/b'};
const shape = P.shape.id;

/** A write that lost its filter or its target would reach more nodes than it says. */
describe('a write with a member its reader does not know', () => {
  const writes: [any, (json: any) => unknown][] = [
    [{v: '1.11', op: 'delete', shape, mode: 'all', filter: {name: 'x'}}, (j) => DeleteBuilder.fromJSON(j)],
    [{v: '1.11', op: 'delete', shape, mode: 'ids', ids: [a.id], keepIncomming: true}, (j) => DeleteBuilder.fromJSON(j)],
    [{v: '1.11', op: 'delete', mode: 'shapeless', ids: [a.id], graph: 'urn:g'}, (j) => DeleteBuilder.fromJSON(j)],
    [{v: '1.12', op: 'update', shape, mode: 'forAll', data: {name: 'x'}, wher: {name: 'y'}}, (j) => UpdateBuilder.fromJSON(j)],
    [{v: '1.11', op: 'upsert', shape, mode: 'for', targetId: a.id, data: {name: 'x'}, minus: []}, (j) => UpdateBuilder.fromJSON(j)],
    [{v: '1.11', op: 'create', shape, data: {name: 'x'}, limit: 1}, (j) => CreateBuilder.fromJSON(j)],
  ];
  test.each(writes)('%j', (json, read) => {
    for (const reader of [fromJSON, lowerMutationJSON, read]) expect(() => reader(json)).toThrow(/does not know/);
    const known = JSON.parse(JSON.stringify(json));
    delete known[Object.keys(json).at(-1)!];
    for (const reader of [fromJSON, lowerMutationJSON, read]) expect(() => reader(known)).not.toThrow();
  });
  test('what core writes is read', () => {
    for (const query of [
      P.create({name: 'x'}).withId(a.id), P.update({name: 'x'}).for(a), P.update({name: 'x'}).forAll(), P.upsert({name: 'x'}).for(a),
      P.update({name: 'x'}).where((p: any) => p.name.equals('y')), P.delete([a, b]), P.deleteAll(), P.deleteWhere((p: any) => p.name.equals('y')),
      new (DeleteBuilder as any)({shape: P, ids: [a], mode: 'ids', keepIncoming: true}),
    ]) {
      const json = JSON.parse(JSON.stringify(query));
      expect(JSON.parse(JSON.stringify(fromJSON(json)))).toEqual(json);
      expect(() => fromJSON({...json, txId: 't1'})).not.toThrow();
      expect(() => lowerMutationJSON({...json, txId: 't1', filter: undefined})).not.toThrow();
    }
  });
});

test('`for` takes one node, not a list', () => {
  for (const list of [[a, b], [a], [a.id], [], new Set([a])]) {
    for (const query of [P.select((p: any) => p.name), P.update({name: 'x'}), P.upsert({name: 'x'})]) {
      expect(() => query.for(list)).toThrow(/one node/);
    }
  }
  expect(() => P.select((p: any) => p.name).for([a, b])).toThrow(/forAll/);
});
