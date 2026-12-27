import {afterAll, beforeAll, describe, expect, jest, test} from '@jest/globals';
import {readdirSync, readFileSync} from 'node:fs';
import type {Server} from 'node:http';
import {connect} from 'node:net';
import {join} from 'node:path';
import {comparable, serverJson} from '../test-helpers/wire-contract/decode';
import type {ResultCaseResult} from '../test-helpers/wire-contract/results';
import type {CaseResult} from '../test-helpers/wire-contract/run';
import {WIRE_VERSION} from '../queries/wireVersion';
import {Prefix} from '../utils/Prefix';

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
/** The properties that are an `rdf:List`: their order is part of an answer. */
const LISTS: string[] = JSON.parse(readFileSync(join(CONTRACT, 'shapes.json'), 'utf8'))
  .shapes.flatMap(({propertyShapes}: any) => propertyShapes)
  .filter(({list}: any) => list)
  .map(({label}: any) => label);
const wireOf = (id: string): string => queries.find((query) => query.id === id).wire;

const METHODS: Record<string, string> = {create: 'createQuery', update: 'updateQuery', upsert: 'updateQuery', delete: 'deleteQuery'};

let server: Server;
let url: string;
let store: any;
let memory: any;
let memoryUrl: string;
let memoryServer: Server;
let createReferenceServer: (options: object) => Promise<Server>;
let listen: (server: Server) => Promise<string>;

/** Send an envelope with the store of `@_linked/server`, as core's query would be. */
const send = (wire: string, txId?: string, to = store): Promise<unknown> => {
  const json = {...JSON.parse(wire), ...(txId && {txId})};
  const method = String(json.kind).startsWith('graph_') ? 'graphQuery' : METHODS[json.op] ?? 'readQuery';
  return to[method]({__queryKind: json.op ?? 'select', ...json, toJSON: () => json});
};

const post = (path: string, body: unknown, token = TOKEN, address = url) =>
  fetch(`${address}${path}`, {method: 'POST', headers: {authorization: `Bearer ${token}`}, body: JSON.stringify(body)});
const call = (method: string, ...args: unknown[]) => post(`/call/@_linked/server/${method}`, {args});
const reset = (address = url) => post('/reset', {}, TOKEN, address);

beforeAll(async () => {
  // Core says it when an update matches no node, which many cases do on purpose.
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  // The setup of the tests loads prefixes, which a server that starts by itself does not have.
  Prefix.load({});
  ({createReferenceServer, listen} = await import('../../translations/contract/server/server.mjs' as string));
  const {RemoteDataset} = await import('../test-helpers/wire-contract/published/shapes/quadstores/RemoteDataset.js' as string);
  server = await createReferenceServer({token: TOKEN, seed: true});
  url = await listen(server);
  store = new RemoteDataset({url, token: TOKEN});
  await store.init();
  memoryServer = await createReferenceServer({token: TOKEN, seed: true, store: 'memory'});
  memoryUrl = await listen(memoryServer);
  memory = new RemoteDataset({url: memoryUrl, token: TOKEN});
  await memory.init();
  // Compiling core for the first time can take longer than the default.
}, 60_000);
const stop = (running: Server) =>
  new Promise<void>((resolve) => {
    running.close(() => resolve());
    running.closeAllConnections();
  });
afterAll(async () => {
  jest.restoreAllMocks();
  await Promise.all([stop(server), stop(memoryServer)]);
});

/** What core cannot turn into SPARQL (`docs/backlog/121-dsl-json-encoder-findings.md`), or refuses to: the server answers with 500. */
const NOT_LOWERED = [
  'create/expression',
  'expr.fields/unnamed-list',
  'select.all/no-properties',
  'select.combinations/report',
  'select.match/paging',
  'select.nested-paging/everything',
  'select.nested-paging/limit',
  'select.nested-paging/limit-offset',
  'select.nested-paging/order-callback',
  'select.nested-paging/order-callback-list',
  'select.nested-paging/order-direction',
  'select.nested-paging/order-label',
  'select.nested-paging/order-list',
  'select.nested-paging/two-levels',
  'select.nested-paging/zero',
  'select.shared-nodes/filtered',
  'select.subselect/outer-path',
  'shape.iri/own-root',
  'update.expression/aggregate',
  'update.expression/size',
  'update/blank-id',
  'update/plain-id',
  'upsert/expression',
];
/** The store has no name for its default graph, so it cannot read it beside others. */
const NO_DEFAULT_GRAPH_NAME = ['count/graphs-on-count', 'select.graphs/portable'];
/** The server has no query extension, so it cannot read a query that calls one. */
const CALLS_EXTENSION = queries.filter(({wire}) => wire.includes('"span.') && !wire.includes('"txId"')).map(({id}) => id);
/** The fixture `PathNode` has the IRI of a shape of core, which keeps its own. */
const OWN_PATH_NODE = ['select.fields/complex-paths', 'where.equals/complex-path'];

describe('the reference server', () => {
  const results = casesOf<ResultCaseResult>('results').filter(({authored}) => !authored);

  test('gives the answers of the contract', async () => {
    expect(results.filter(({reference}) => !reference)).toEqual([]);
    for (const {id, query, answer} of results) {
      await reset();
      const wire = wireOf(query);
      expect({id, answer: comparable(serverJson(await send(wire)), wire, LISTS)}).toEqual({id, answer: comparable(answer, wire, LISTS)});
    }
  }, 60_000);

  test('gives them on `InMemoryDataset` as well, or refuses with 501', async () => {
    let answered = 0;
    for (const {id, query, answer} of results) {
      await reset(memoryUrl);
      const wire = wireOf(query);
      const own = await send(wire, undefined, memory).catch((error) => error);
      if (own instanceof Error) expect({id, status: (own as any).status}).toEqual({id, status: 501});
      else {
        answered++;
        expect({id, answer: comparable(serverJson(own), wire, LISTS)}).toEqual({id, answer: comparable(answer, wire, LISTS)});
      }
    }
    expect(answered).toBeGreaterThan(40);
  }, 60_000);

  test('runs every query of the contract but those it cannot', async () => {
    const live = queries.filter(({kind, undecodable, wire}) => !undecodable && !/^triples/.test(kind) && !/"@ctx"|"txId"/.test(wire));
    expect(live.length).toBeGreaterThan(850);
    const failed: Record<number, string[]> = {};
    for (const {id, wire} of live) {
      await reset();
      const {kind, graph, recordClass} = JSON.parse(wire);
      if (/^graph_(replace|patch)$/.test(kind)) {
        const record = recordClass.endsWith('/DraftGraph') ? {} : {package: '@example/app'};
        await send(JSON.stringify({kind: 'graph_create', graph, recordClass, record}));
      }
      await send(wire).catch((error) => (failed[error.status ?? error.cause?.status] ??= []).push(id));
    }
    for (const ids of Object.values(failed)) ids.sort();
    expect(failed).toEqual({400: [...CALLS_EXTENSION, ...OWN_PATH_NODE].sort(), 500: NOT_LOWERED, 501: NO_DEFAULT_GRAPH_NAME});
  }, 60_000);

  test('takes the shapes and the data of an app, and finds instances of subclasses', async () => {
    const NS = 'https://app.example.org/';
    const shape = (name: string, rest: object = {}) => ({
      id: `${NS}shape/${name}`,
      label: name,
      targetClass: {id: `${NS}${name}`},
      propertyShapes: [{id: `${NS}shape/${name}.title`, label: 'title', path: {id: `${NS}title`}, maxCount: 1}],
      ...rest,
    });
    const app = await createReferenceServer({
      shapes: [shape('Work'), shape('Book', {extends: {id: `${NS}shape/Work`}})],
      data: `@prefix : <${NS}> . @prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .
        :Book rdfs:subClassOf :Work . :a a :Work ; :title "A" . :b a :Book ; :title "B" .`,
    });
    const address = await listen(app);
    const ask = async (method: string, query: object) =>
      (await post(`/call/@_linked/server/${method}`, {args: [{v: WIRE_VERSION, shape: `${NS}shape/Work`, ...query}]}, TOKEN, address)).json();
    try {
      await ask('createQuery', {op: 'create', shape: `${NS}shape/Book`, data: {__id: `${NS}c`, title: 'C'}});
      expect(await ask('readQuery', {fields: ['title'], where: {title: {'>': 'A'}}, sortBy: [{title: 'DESC'}]})).toEqual([
        {id: `${NS}c`, title: 'C'},
        {id: `${NS}b`, title: 'B'},
      ]);
      await post('/reset', {}, TOKEN, address);
      expect(await ask('readQuery', {op: 'count'})).toBe(2);
    } finally {
      await stop(app);
    }
  });

  test('follows a chain of classes through several graphs at once', async () => {
    const [NS, SUB] = ['https://app.example.org/', 'http://www.w3.org/2000/01/rdf-schema#subClassOf'];
    const shape = (name: string) => ({id: `${NS}shape/${name}`, label: name, targetClass: {id: NS + name}, propertyShapes: []});
    const app = await createReferenceServer({shapes: ['A', 'B', 'C', 'D'].map(shape), data: `<${NS}B> <${SUB}> <${NS}A> .`});
    const address = await listen(app);
    const ask = async (method: string, query: object) => (await post(`/call/@_linked/server/${method}`, {args: [query]}, TOKEN, address)).json();
    try {
      for (const [below, above] of ['CB', 'DC']) {
        const content = {mediaType: 'text/turtle', text: `<${NS}${below}> <${SUB}> <${NS}${above}> .`};
        const recordClass = 'https://linked.cm/ont/core/OntologyGraph';
        await ask('graphQuery', {kind: 'graph_create', graph: `${NS}graph/${below}`, recordClass, record: {package: '@example/app'}, content});
      }
      await ask('createQuery', {v: WIRE_VERSION, op: 'create', shape: `${NS}shape/D`, data: {__id: `${NS}d`}});
      expect(await ask('readQuery', {v: WIRE_VERSION, op: 'count', shape: `${NS}shape/A`})).toBe(1);
    } finally {
      await stop(app);
    }
  });

  test('holds transactions on `InMemoryDataset`', async () => {
    await reset(memoryUrl);
    const [count, all] = [wireOf('count/shape'), wireOf('delete/all')];
    const txId = await memory.beginTransaction();
    await send(all, txId, memory);
    expect([await send(count, txId, memory), await send(count, undefined, memory)]).toEqual([0, 4]);
    await memory.commit(txId);
    expect(await send(count, undefined, memory)).toBe(0);
    await expect(memory.commit(txId)).rejects.toMatchObject({status: 409, code: 'transaction-unknown'});
    await expect(memory.rollback(txId)).resolves.toBeUndefined();
  });

  test('does not take a transaction from before a reset for a new one', async () => {
    const old = await memory.beginTransaction();
    await reset(memoryUrl);
    const txId = await memory.beginTransaction();
    await expect(memory.commit(old)).rejects.toMatchObject({status: 409, code: 'transaction-unknown'});
    await memory.commit(txId);
  });

  test('answers a request that is too large, to a client that sends all of it first', async () => {
    const {hostname, port} = new URL(url);
    const body = Buffer.alloc(30_000_000, 'x');
    const status = await new Promise((resolve, reject) => {
      const socket = connect(Number(port), hostname).once('error', reject);
      let answer = '';
      socket.write(`POST /call/@_linked/server/readQuery HTTP/1.1\r\nhost: x\r\nauthorization: Bearer ${TOKEN}\r\ncontent-length: ${body.length}\r\nconnection: close\r\n\r\n`);
      // Reads nothing before everything is sent.
      socket.write(body, () => socket.on('data', (part) => (answer += part)).on('end', () => resolve(answer.split(' ')[1])));
    });
    expect(status).toBe('413');
  });

  test('ends a transaction with a failed query, and refuses a commit after another write', async () => {
    await reset(memoryUrl);
    const failed = await memory.beginTransaction();
    await expect(send(wireOf('group-by/count'), failed, memory)).rejects.toMatchObject({status: 501, code: 'unsupported-query-feature', detail: expect.stringContaining('groupBy')});
    await expect(send(wireOf('count/shape'), failed, memory)).rejects.toMatchObject({status: 409, code: 'transaction-unknown'});
    const late = await memory.beginTransaction();
    await send(wireOf('delete/all'), late, memory);
    await send(wireOf('update/several'), undefined, memory);
    await expect(memory.commit(late)).rejects.toMatchObject({status: 500});
  });

  test('takes the updates with which a sync tries out the class hierarchy', async () => {
    await reset();
    const [cls, top] = ['https://app.example.org/Default', 'http://www.w3.org/ns/sparql-service-description#NamedGraph'];
    const change = async (subClassOf: object) =>
      (await call('updateQuery', {v: WIRE_VERSION, op: 'update', shape: 'https://linked.cm/shape/core/ClassAxioms', mode: 'for', data: {subClassOf}, targetId: cls})).json();
    expect(await change({'@add': [{'@id': top}]})).toEqual({id: cls, subClassOf: {added: [{id: top}], removed: []}});
    expect(await change({'@remove': [top]})).toEqual({id: cls, subClassOf: {added: [], removed: [{id: top}]}});
  });

  test('has none on the SPARQL store', async () => {
    expect(store.supports).not.toContain('transactions');
    await expect(store.beginTransaction()).rejects.toMatchObject({status: 501, code: 'transactions-unsupported'});
    await expect(send(wireOf('count/shape'), 't-1')).rejects.toMatchObject({status: 409, code: 'transaction-unknown'});
    await expect(store.commit('t-1')).rejects.toMatchObject({status: 409, code: 'transaction-unknown'});
  });

  test('refuses what the data server refuses', async () => {
    expect((await post('/call/@_linked/server/ping', {args: []}, 'other')).status).toBe(401);
    const fromPage = await fetch(`${url}/reset`, {method: 'POST', headers: {origin: 'https://app.example.org', authorization: `Bearer ${TOKEN}`}});
    expect(fromPage.status).toBe(403);
    expect((await call('nothing')).status).toBe(404);
    expect((await call('constructor')).status).toBe(404);
    expect((await call('readQuery', JSON.parse(wireOf('delete/all')))).status).toBe(400);
    expect((await call('createQuery', JSON.parse(wireOf('delete/all')))).status).toBe(400);
    expect((await call('deleteQuery', {...JSON.parse(wireOf('delete/one')), keepIncoming: true})).status).toBe(400);
    expect((await call('readQuery', JSON.parse(wireOf('context/where')))).status).toBe(400);
    expect((await call('commit')).status).toBe(400);
    await reset();
    const graph = await call('graphQuery', JSON.parse(wireOf('graph-queries/replace')));
    expect([graph.status, await graph.json()]).toEqual([409, {error: expect.any(String), code: 'graph-not-registered'}]);
    const inMemory = send(wireOf('graph-queries/drop'), undefined, memory);
    await expect(inMemory).rejects.toMatchObject({code: 'unsupported-query-kind'});
  });
});
