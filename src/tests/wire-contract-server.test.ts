import {afterAll, beforeAll, describe, expect, jest, test} from '@jest/globals';
import {readdirSync, readFileSync} from 'node:fs';
import type {Server} from 'node:http';
import {join} from 'node:path';
import type {ResultCaseResult} from '../test-helpers/wire-contract/results';
import type {CaseResult} from '../test-helpers/wire-contract/run';

/**
 * The reference server of the wire contract, as a library uses it: the store of `@_linked/server` talks to it
 * over HTTP. No shape is registered here, so the server knows only those of the contract's files.
 */
const CONTRACT = 'translations/contract';
const TOKEN = 'test-token';

const casesOf = <Case>(layer: string): Case[] =>
  readdirSync(join(CONTRACT, 'cases', layer)).flatMap(
    (name) => JSON.parse(readFileSync(join(CONTRACT, 'cases', layer, name), 'utf8')).cases,
  );
const queries = casesOf<CaseResult>('dsl').filter(({wire, kind}) => wire !== undefined && kind !== 'fieldset');
const wireOf = (id: string): string => queries.find((query) => query.id === id).wire;

const METHODS: Record<string, string> = {create: 'createQuery', update: 'updateQuery', upsert: 'updateQuery', delete: 'deleteQuery'};

let server: Server;
let url: string;
let store: any;

/** Send an envelope with the store of `@_linked/server`, as core's query would be. */
const send = (wire: string, txId?: string): Promise<unknown> => {
  const json = {...JSON.parse(wire), ...(txId && {txId})};
  return store[METHODS[json.op] ?? 'readQuery']({__queryKind: json.op ?? 'select', toJSON: () => json});
};

const post = (path: string, body: unknown, token = TOKEN) =>
  fetch(`${url}${path}`, {method: 'POST', headers: {authorization: `Bearer ${token}`}, body: JSON.stringify(body)});
const call = (method: string, ...args: unknown[]) => post(`/call/@_linked/server/${method}`, {args});
const reset = () => post('/reset', {});

/** Sorted at every level, as the server promises no order nobody asked for; a date as the server writes it. */
const unordered = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(unordered).sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1));
  if (value instanceof Date) return {__dt: value.toISOString()};
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)).map(([key, item]) => [key, unordered(item)]));
};

beforeAll(async () => {
  // Core says it when an update matches no node, which many cases do on purpose.
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  const {createReferenceServer, listen} = await import('../../translations/contract/server/server.mjs' as string);
  const {RemoteDataset} = await import('../test-helpers/wire-contract/published/shapes/quadstores/RemoteDataset.js' as string);
  server = await createReferenceServer({token: TOKEN, seed: true});
  url = await listen(server);
  store = new RemoteDataset({url, token: TOKEN});
  await store.init();
  // Compiling core for the first time can take longer than the default.
}, 60_000);
afterAll(() => new Promise<void>((resolve) => {
  jest.restoreAllMocks();
  server.close(() => resolve());
  server.closeAllConnections();
}));

describe('the reference server', () => {
  const results = casesOf<ResultCaseResult>('results').filter(({authored}) => !authored);

  test('gives the answers of the contract', async () => {
    const cases = results.filter(({reference}) => reference);
    expect(cases.length).toBeGreaterThan(40);
    for (const {id, query, answer} of cases) {
      await reset();
      expect({id, answer: unordered(await send(wireOf(query)))}).toEqual({id, answer: unordered(JSON.parse(answer))});
    }
  });

  test('refuses the rest with 501', async () => {
    for (const {id, query} of results.filter(({reference}) => !reference)) {
      await reset();
      const status = await send(wireOf(query)).then(() => 200, (error) => error.status);
      expect({id, status}).toEqual({id, status: 501});
    }
  });

  test('decodes every query core can', async () => {
    // The fixture `PathNode` has the IRI of a shape of core, which keeps its own.
    const ownPathNode = ['select.fields/complex-paths', 'where.equals/complex-path'];
    const live = queries.filter(({kind, undecodable, wire}) => !undecodable && !/^(graph|triples)/.test(kind) && !wire.includes('"@ctx"'));
    const invalid: string[] = [];
    for (const {id, wire} of live) {
      await send(wire).catch((error) => error.status === 400 && invalid.push(id));
    }
    expect(invalid).toEqual(ownPathNode);
  });

  test('holds transactions', async () => {
    await reset();
    const [count, all] = [wireOf('count/shape'), wireOf('delete/all')];
    const txId = await store.beginTransaction();
    await send(all, txId);
    expect([await send(count, txId), await send(count)]).toEqual([0, 4]);
    await store.commit(txId);
    expect(await send(count)).toBe(0);
    await expect(store.commit(txId)).rejects.toMatchObject({status: 409, code: 'transaction-unknown'});
    await expect(store.rollback(txId)).resolves.toBeUndefined();
  });

  test('ends a transaction with a failed query, and refuses a commit after another write', async () => {
    await reset();
    const failed = await store.beginTransaction();
    await expect(send(wireOf('group-by/count'), failed)).rejects.toMatchObject({status: 501, code: 'unsupported-query-feature', detail: expect.stringContaining('groupBy')});
    await expect(send(wireOf('count/shape'), failed)).rejects.toMatchObject({status: 409, code: 'transaction-unknown'});
    const late = await store.beginTransaction();
    await send(wireOf('delete/all'), late);
    await send(wireOf('update/several'));
    await expect(store.commit(late)).rejects.toMatchObject({status: 500});
  });

  test('refuses what the data server refuses', async () => {
    expect((await post('/call/@_linked/server/ping', {args: []}, 'other')).status).toBe(401);
    expect((await call('nothing')).status).toBe(404);
    expect((await call('constructor')).status).toBe(404);
    expect((await call('readQuery', JSON.parse(wireOf('delete/all')))).status).toBe(400);
    expect((await call('createQuery', JSON.parse(wireOf('delete/all')))).status).toBe(400);
    expect((await call('deleteQuery', {...JSON.parse(wireOf('delete/one')), keepIncoming: true})).status).toBe(400);
    expect((await call('readQuery', JSON.parse(wireOf('context/where')))).status).toBe(400);
    expect((await call('commit')).status).toBe(400);
    const graph = await call('graphQuery', JSON.parse(wireOf('graph-queries/drop')));
    expect([graph.status, await graph.json()]).toEqual([501, {error: expect.any(String), code: 'unsupported-query-kind'}]);
  });
});
