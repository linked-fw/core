import {describe, expect, test} from '@jest/globals';
import {Person} from '../test-helpers/query-fixtures';
import {entity} from '../test-helpers/test-utils';
import {CreateBuilder} from '../queries/CreateBuilder';
import {DeleteBuilder} from '../queries/DeleteBuilder';
import {SelectBuilder} from '../queries/QueryBuilder';
import {fromJSON} from '../queries/fromJSON';
import {inTransaction, txIdOf} from '../queries/transactionQuery';
import {isLinkedInstance} from '../utils/linkedError';
import {Expr} from '../expressions/Expr';
import type {IDataset} from '../interfaces/IDataset';

/** A query built from a transaction view stays in the transaction (backlog 121, finding 45). */
const tx = <Q extends {toJSON(): unknown}>(q: Q) => inTransaction(q as any, 't') as any;

const expectInTx = (built: any, bare: any) => {
  expect(txIdOf(built)).toBe('t');
  const {txId, ...json} = built.toJSON();
  expect(txId).toBe('t');
  expect(JSON.stringify(json)).toBe(JSON.stringify(bare.toJSON()));
  expect(Object.keys(built.toJSON()).pop()).toBe('txId');
};

describe('a step after inTransaction', () => {
  const select = () => Person.select((p) => ({name: p.name, n: Expr.count()}));

  test('of a select', () => {
    const steps: ((q: any) => any)[] = [
      (q) => q.limit(3),
      (q) => q.where((p: any) => p.name.equals('Moa')).orderBy((p: any) => p.name).offset(1),
      (q) => q.for(entity('p1')),
      (q) => q.toCount(),
      (q) => q.toCount().from('urn:g'),
      (q) => q.groupBy('name'),
      (q) => q.groupBy('name').having('n', (n: any) => n.gt(1)).limit(2),
    ];
    for (const step of steps) expectInTx(step(tx(select())), step(select()));
  });

  test('of an update, a create and a delete', () => {
    expectInTx(tx(Person.update({hobby: 'Go'})).for(entity('p1')), Person.update({hobby: 'Go'}).for(entity('p1')));
    expectInTx(tx(CreateBuilder.from(Person)).set({name: 'Moa'}), CreateBuilder.from(Person).set({name: 'Moa'} as any));
    const moa = (p: any) => p.name.equals('Moa');
    expectInTx(tx(DeleteBuilder.from(Person)).where(moa), DeleteBuilder.from(Person).where(moa));
  });

  test('of a query read from the wire', () => {
    const read = fromJSON(tx(select()).toJSON()) as any;
    expectInTx(read.limit(3), (fromJSON(select().toJSON() as any) as any).limit(3));
  });

  test('reaches the store with exec, count and exists', async () => {
    const seen: unknown[] = [];
    const store = {
      supports: ['ask', 'groupBy', 'transactions'],
      readQuery: async (q: any) => {
        seen.push([q.__queryKind, txIdOf(q)]);
        return q.__queryKind === 'count' ? 0 : q.__queryKind === 'ask' ? false : [];
      },
    } as unknown as IDataset;
    await tx(select()).limit(3).exec(store);
    await tx(select()).count(store);
    await tx(select()).exists(store);
    await tx(select()).groupBy('name').exec(store);
    expect(seen).toEqual([['select', 't'], ['count', 't'], ['ask', 't'], ['select', 't']]);
  });

  test('leaves the query itself outside the transaction, and the view a builder', () => {
    const query = Person.select((p) => p.name);
    const view = tx(query);
    view.limit(3);
    expect(txIdOf(query)).toBeUndefined();
    expect(txIdOf(query.limit(3))).toBeUndefined();
    expect(isLinkedInstance(view, SelectBuilder)).toBe(true);
    expect(view.shape).toBe(query.shape);
  });
});
