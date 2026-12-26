import {afterEach, beforeEach, describe, expect, jest, test} from '@jest/globals';
import {Shape} from '../shapes/Shape';
import {literalProperty} from '../shapes/SHACL';
import {linkedPackage} from '../utils/Package';
import {LinkedStorage} from '../utils/LinkedStorage';
import {TransactionEndedError} from '../utils/Transaction';
import {isOutcomeUnknown} from '../utils/outcomeUnknown';
import {subscribeQueryDispatch, type QueryDispatchEvent} from '../queries/queryDispatch';
import type {IDataset} from '../interfaces/IDataset';

/**
 * A commit that ends without a clear answer may have been carried out: its state is `unknown`, never
 * `rolledBack`. A refusal is `rolledBack`, unless a store kept something, which is `failed`.
 */
const {linkedShape} = linkedPackage('outcome-unknown-test');
const ex = (term: string) => ({id: `http://example.org/ou/${term}`});

@linkedShape
class One extends Shape {
  static targetClass = ex('One');
  @literalProperty({path: ex('name'), maxCount: 1}) get name(): string { return ''; }
}
@linkedShape
class Two extends Shape {
  static targetClass = ex('Two');
  @literalProperty({path: ex('name'), maxCount: 1}) get name(): string { return ''; }
}
const O = One as any;
const T = Two as any;

/** An error as `RemoteDataset` throws it. */
const http = (status: number, extra: object = {}) => Object.assign(new Error(`answered ${status}`), {url: 'http://s', status, ...extra});
const LOST = http(502);
const REFUSED = http(409, {code: 'transaction-unknown', detail: 'Unknown transaction'});

/** Records what it is sent; `fails` makes a method reject. */
class FakeStore {
  sent: string[] = [];
  fails: {[method: string]: unknown} = {};
  readonly supports: readonly any[];
  constructor(readonly id: string, transactions = true) {
    this.supports = transactions ? ['transactions', 'ask'] : ['ask'];
  }
  private answer(method: string, value: unknown): Promise<any> {
    this.sent.push(method);
    return this.fails[method] ? Promise.reject(this.fails[method]) : Promise.resolve(value);
  }
  readQuery() { return this.answer('read', []); }
  createQuery() { return this.answer('create', {id: ex('new').id}); }
  updateQuery() { return this.answer('update', {}); }
  deleteQuery() { return this.answer('delete', {deleted: [], count: 0}); }
  beginTransaction() { return this.answer('begin', `tx-${this.id}`); }
  commit() { return this.answer('commit', undefined); }
  rollback() { return this.answer('rollback', undefined); }
}
const stores = (a: FakeStore, b: FakeStore = a) => {
  LinkedStorage.setDatasetForShapes(a as unknown as IDataset, One);
  LinkedStorage.setDatasetForShapes(b as unknown as IDataset, Two);
};
const failure = (run: Promise<unknown>): Promise<any> => run.then(() => { throw new Error('did not reject'); }, (err) => err);

let warn: jest.SpiedFunction<typeof console.warn>;
beforeEach(() => { warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined); });
afterEach(() => { warn.mockRestore(); });

describe('isOutcomeUnknown', () => {
  test.each<[string, unknown]>([
    ['no answer', http(0)],
    ['408, also with the JSON of the server', http(408, {detail: 'late'})],
    ['502', http(502)],
    ['504 with a body', http(504, {detail: 'gateway timeout'})],
    ['524', http(524)],
    ['a 500 without the words of the server', http(500)],
    ['a 503 without them', http(503)],
    ['a 200 that is no JSON', http(200)],
    ['a timeout', Object.assign(new Error('timed out'), {name: 'TimeoutError'})],
    ['an abort', Object.assign(new Error('aborted'), {name: 'AbortError'})],
    ['a connection that was reset', Object.assign(new Error('x'), {code: 'ECONNRESET'})],
    ['a failed fetch', new TypeError('fetch failed')],
    ['a cause below', Object.assign(new Error('wrapped'), {cause: http(502)})],
    ['an error that says so', Object.assign(http(500, {detail: 'no'}), {outcomeUnknown: true})],
  ])('%s: yes', (_name, err) => expect(isOutcomeUnknown(err)).toBe(true));

  test.each<[string, unknown]>([
    ['a refusal with a status', REFUSED],
    ['a 500 in the words of the server', http(500, {detail: 'internal server error'})],
    ['a 404', http(404)],
    ['a redirect', http(302)],
    ['no url, so nothing was sent', http(0, {url: ''})],
    ['any other error', new Error('conflict')],
    ['a mistake in code', new TypeError('x is not a function')],
    ['no error at all', undefined],
    ['an error that says so', Object.assign(http(502), {outcomeUnknown: false})],
    ['an error that is its own cause', (() => { const e: any = new Error('x'); e.cause = e; return e; })()],
  ])('%s: no', (_name, err) => expect(isOutcomeUnknown(err)).toBe(false));
});

describe('a commit', () => {
  test('without a clear answer is unknown, and so are later calls', async () => {
    const a = new FakeStore('a');
    stores(a);
    a.fails.commit = LOST;
    const tx = LinkedStorage.begin();
    await O.create({name: 'x'}).exec(tx);
    expect(await failure(tx.commit())).toBe(LOST);
    expect(tx.state).toBe('unknown');
    expect(tx.failedWith).toBe(LOST);
    for (const later of [tx.commit(), O.create({name: 'y'}).exec(tx)]) {
      const err = await failure(later);
      expect(err).toBeInstanceOf(TransactionEndedError);
      expect(err.message).toMatch(/may or may not have been committed.*answered 502/);
    }
    await tx.rollback(); // a catch that rolls back does not hide the error, and claims nothing
    expect(tx.state).toBe('unknown');
    expect(a.sent).toEqual(['begin', 'create', 'commit', 'rollback']);
  });

  test('that is refused is rolled back', async () => {
    const a = new FakeStore('a');
    stores(a);
    a.fails.commit = REFUSED;
    const tx = LinkedStorage.begin();
    await O.create({name: 'x'}).exec(tx);
    expect(await failure(tx.commit())).toBe(REFUSED);
    expect(tx.state).toBe('rolledBack');
    await tx.rollback();
  });

  test('of several stores: the first is unknown, the next is rolled back', async () => {
    const [a, b] = [new FakeStore('a'), new FakeStore('b')];
    stores(a, b);
    a.fails.commit = LOST;
    const tx = LinkedStorage.begin();
    await O.create({name: 'x'}).exec(tx);
    await T.create({name: 'y'}).exec(tx);
    expect(await failure(tx.commit())).toBe(LOST);
    expect(tx.state).toBe('unknown');
    expect(b.sent).toEqual(['begin', 'create', 'rollback']);
  });

  test.each([['is unknown', LOST, true, /committed in a and got no clear answer from b, which may have committed too/], ['refused', REFUSED, false, /committed in a and failed in b/]] as const)(
    'of several stores: the first committed, the second %s', async (_name, err, unknown, message) => {
      const [a, b] = [new FakeStore('a'), new FakeStore('b')];
      stores(a, b);
      b.fails.commit = err;
      const tx = LinkedStorage.begin();
      await O.create({name: 'x'}).exec(tx);
      await T.create({name: 'y'}).exec(tx);
      const partial = await failure(tx.commit());
      expect(partial.message).toMatch(message);
      expect(partial.cause).toBe(err);
      expect(isOutcomeUnknown(partial)).toBe(unknown);
      expect(tx.state).toBe('failed');
      await expect(tx.rollback()).rejects.toThrow(TransactionEndedError);
    });

  test('reports what may have been written, marked, and nothing that was rolled back', async () => {
    const [a, b] = [new FakeStore('a'), new FakeStore('b')];
    stores(a, b);
    const events: QueryDispatchEvent[] = [];
    const off = subscribeQueryDispatch((e) => events.push(e));
    try {
      for (const err of [LOST, REFUSED]) {
        a.fails.commit = err;
        const tx = LinkedStorage.begin();
        await O.create({name: 'x'}).exec(tx);
        await T.create({name: 'y'}).exec(tx);
        events.length = 0;
        await failure(tx.commit());
        expect(events.map((e) => [e.kind, (e.target as any).id, e.outcomeUnknown])).toEqual(err === LOST ? [['create', 'a', true]] : []);
      }
    } finally {
      off();
    }
  });
});

describe('LinkedStorage.transaction(fn)', () => {
  test('passes the error of its commit on, which tells by code', async () => {
    const a = new FakeStore('a');
    stores(a);
    a.fails.commit = LOST;
    let state = () => '';
    const err = await failure(LinkedStorage.transaction(async (tx) => { state = () => tx.state; await O.create({name: 'x'}).exec(tx); }));
    expect(err).toBe(LOST);
    expect(isOutcomeUnknown(err)).toBe(true);
    expect(state()).toBe('unknown');
  });

  test('rejects when fn swallowed the error of its own commit, or of a query', async () => {
    const a = new FakeStore('a');
    stores(a);
    a.fails.commit = LOST;
    const unclear = await failure(LinkedStorage.transaction(async (tx) => { await O.create({name: 'x'}).exec(tx); await tx.commit().catch(() => {}); }));
    expect(unclear).toBeInstanceOf(TransactionEndedError);
    expect(unclear.message).toMatch(/may or may not have been committed/);
    expect(isOutcomeUnknown(unclear)).toBe(true);
    a.fails.create = LOST;
    const undone = await failure(LinkedStorage.transaction(async (tx) => { await O.create({name: 'x'}).exec(tx).catch(() => {}); }));
    expect(undone.message).toMatch(/rolled back after a failed query.*nothing it wrote was committed/);
    expect(isOutcomeUnknown(undone)).toBe(false);
  });
});

describe('a store without transactions keeps what was written there', () => {
  const plain = () => new FakeStore('p', false);

  test.each<[string, (a: FakeStore) => Promise<any>, string]>([
    ['a rollback after a write', async () => { const tx = LinkedStorage.begin(); await O.create({name: 'x'}).exec(tx); await tx.rollback(); await tx.rollback(); return tx; }, 'failed'],
    ['a rollback after a read', async () => { const tx = LinkedStorage.begin(); await O.select().exec(tx); await tx.rollback(); return tx; }, 'rolledBack'],
    ['a query that fails after a write', async (a) => {
      const tx = LinkedStorage.begin();
      await O.create({name: 'x'}).exec(tx);
      a.fails.update = REFUSED;
      expect(await failure(O.update({name: 'y'}).for(ex('x')).exec(tx))).toBe(REFUSED);
      await tx.rollback();
      await expect(tx.commit()).rejects.toThrow(/rolled back after a failed query.*except in p, which kept/);
      return tx;
    }, 'failed'],
    ['a first write that is refused', async (a) => { a.fails.create = REFUSED; const tx = LinkedStorage.begin(); await failure(O.create({name: 'x'}).exec(tx)); return tx; }, 'rolledBack'],
    ['a first write without a clear answer', async (a) => { a.fails.create = LOST; const tx = LinkedStorage.begin(); await failure(O.create({name: 'x'}).exec(tx)); return tx; }, 'failed'],
    ['a write that lands after the rollback', async (a) => {
      const tx = LinkedStorage.begin();
      a.fails.update = REFUSED;
      await Promise.allSettled([O.update({name: 'y'}).for(ex('x')).exec(tx), O.create({name: 'x'}).exec(tx)]);
      return tx;
    }, 'failed'],
    ['a commit', async () => { const tx = LinkedStorage.begin(); await O.create({name: 'x'}).exec(tx); await tx.commit(); return tx; }, 'committed'],
  ])('%s', async (_name, run, state) => {
    const a = plain();
    stores(a);
    expect((await run(a)).state).toBe(state);
  });

  test('also when the commit of another store fails', async () => {
    for (const err of [REFUSED, LOST]) {
      const [a, b] = [plain(), new FakeStore('b')];
      stores(a, b);
      b.fails.commit = err;
      const tx = LinkedStorage.begin();
      await O.create({name: 'x'}).exec(tx);
      await T.create({name: 'y'}).exec(tx);
      expect(await failure(tx.commit())).toBe(err);
      expect(tx.state).toBe('failed');
      await tx.rollback();
    }
  });
});
