/**
 * The reference server: core's `InMemoryDataset` behind the protocol of a data server, so that the
 * libraries of all languages can run against one and the same store. For tests only; see README.md.
 *
 *     node server.mjs --port 0 --token secret --seed
 *
 * prints its address, `http://127.0.0.1:<port>`, as the first line.
 */
import {readFileSync, realpathSync} from 'node:fs';
import {createServer} from 'node:http';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
// The package itself registers the shapes core ships.
import '@_linked/core';
import {InMemoryDataset} from '@_linked/core/memory/InMemoryDataset';
import {fromJSON} from '@_linked/core/queries/fromJSON';
import {parseGraphQuery} from '@_linked/core/queries/graphQuery';
import {assertQuerySupported} from '@_linked/core/queries/queryDispatch';
import {readKindOf, readKindOfJSON} from '@_linked/core/queries/readQuery';
import {fromWire} from '@_linked/core/shapes/nodeShapeWire';
import {Prefix} from '@_linked/core/utils/Prefix';
import {ShapeCatalog} from '@_linked/core/utils/ShapeCatalog';

const PATH = '/call/@_linked/server/';
const MAX_BODY = 10_000_000;

class Refusal extends Error {
  constructor(status, message, code) {
    super(message);
    Object.assign(this, {status, code});
  }
}

const readJson = (name) => JSON.parse(readFileSync(new URL(`../${name}`, import.meta.url), 'utf8'));

/** The shapes of the contract, as data. */
function contractCatalog(shapes) {
  const untag = (value) => (value && typeof value === 'object' && '@date' in value ? new Date(value['@date']) : value);
  const own = shapes.filter(({builtIn}) => !builtIn);
  return ShapeCatalog.from(
    own.map(({name, package: _package, ts, labels, propertyShapes, ...shape}) =>
      fromWire({
        ...shape,
        label: name,
        propertyShapes: propertyShapes.map((property) =>
          Object.fromEntries(Object.entries(property).map(([key, value]) => [key, untag(value)])),
        ),
      }),
    ),
  );
}

function hasContext(value) {
  if (!value || typeof value !== 'object') return false;
  return Object.hasOwn(value, '@ctx') || Object.values(value).some(hasContext);
}

function decode(json, catalog) {
  if (hasContext(json)) throw new Refusal(400, 'Query context references (@ctx) are not accepted by the generic query endpoints');
  if (json?.op === 'delete' && json.keepIncoming === true) {
    throw new Refusal(400, 'keepIncoming is not accepted by the generic query endpoints');
  }
  try {
    return fromJSON(json, {catalog});
  } catch {
    throw new Refusal(400, 'Invalid query');
  }
}

function decodeRead(json, catalog) {
  let kind;
  try {
    kind = readKindOfJSON(json);
  } catch (error) {
    throw new Refusal(400, error.message);
  }
  if (kind === 'triples' || kind === 'triples_terms') {
    throw new Refusal(400, `This server's readQuery does not answer ${kind === 'triples' ? 'triples' : 'terms'} reads`);
  }
  const query = decode(json, catalog);
  if (readKindOf(query) !== kind) throw new Refusal(400, 'Invalid query');
  return query;
}

const WRITES = {createQuery: ['create'], updateQuery: ['update', 'upsert'], deleteQuery: ['delete']};

function decodeWrite(method, json, catalog) {
  if (!WRITES[method].includes(json?.op)) throw new Refusal(400, 'Invalid query');
  return decode(json, catalog);
}

/** Refuse a feature the store does not list, as the data server does before it hands the query on. */
function supported(dataset, query) {
  try {
    assertQuerySupported(dataset, query);
  } catch (error) {
    throw new Refusal(501, error.message, 'unsupported-query-feature');
  }
  return query;
}

/** The same status and code for a failure as the data server of `@_linked/server`. */
function refusalOf(error) {
  if (error instanceof Refusal) return error;
  if (error?.name === 'InMemoryQueryRefusal') return new Refusal(501, error.message);
  if (/ is unknown or expired\.$/.test(error?.message)) return new Refusal(409, error.message, 'transaction-unknown');
  return new Refusal(500, error?.message ?? String(error));
}

/** As JSON; a date is `{"__dt": "<ISO text>"}`, and nothing is `null`. */
function toJson(value) {
  const convert = (v) => {
    if (v instanceof Date) return {__dt: v.toISOString()};
    if (Array.isArray(v)) return v.map(convert);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([key, item]) => [key, convert(item)]));
    return v;
  };
  return JSON.stringify(convert(value) ?? null);
}

class Store {
  constructor(catalog, seed) {
    this.catalog = catalog;
    this.seed = seed;
  }

  async reset() {
    this.dataset = new InMemoryDataset({id: 'reference'});
    for (const wire of this.seed) await this.dataset.createQuery(decode(JSON.parse(wire), this.catalog));
  }

  ping() {
    return {ok: true, supports: ['transactions']};
  }

  beginTransaction() {
    return this.dataset.beginTransaction();
  }

  async commit(txId) {
    this.checkTxId(txId);
    await this.dataset.commit(txId);
  }

  async rollback(txId) {
    this.checkTxId(txId);
    await this.dataset.rollback(txId);
  }

  readQuery(json) {
    return this.query(json, async () => this.dataset.readQuery(supported(this.dataset, decodeRead(json, this.catalog))));
  }

  createQuery(json) {
    return this.query(json, async () => this.dataset.createQuery(decodeWrite('createQuery', json, this.catalog)));
  }

  updateQuery(json) {
    return this.query(json, async () => this.dataset.updateQuery(decodeWrite('updateQuery', json, this.catalog)));
  }

  deleteQuery(json) {
    return this.query(json, async () => this.dataset.deleteQuery(decodeWrite('deleteQuery', json, this.catalog)));
  }

  async graphQuery(json) {
    if (json && typeof json === 'object' && 'txId' in json) {
      await this.abandon(json);
      throw new Refusal(400, 'A graph query does not run in a transaction');
    }
    try {
      parseGraphQuery(json);
    } catch {
      throw new Refusal(400, 'Invalid graph query');
    }
    throw new Refusal(501, 'This server has no named graphs', 'unsupported-query-kind');
  }

  checkTxId(txId) {
    if (typeof txId !== 'string' || !txId) throw new Refusal(400, 'Expected a transaction id');
  }

  /** A query that fails ends its transaction. */
  async query(json, run) {
    try {
      return await run();
    } catch (error) {
      await this.abandon(json);
      throw error;
    }
  }

  async abandon(json) {
    if (typeof json?.txId === 'string') await this.dataset.rollback(json.txId);
  }
}

const METHODS = ['ping', 'beginTransaction', 'commit', 'rollback', 'readQuery', 'createQuery', 'updateQuery', 'deleteQuery', 'graphQuery'];

async function readBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY) throw new Refusal(413, 'The request is too large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function answer(store, token, request) {
  if (token && request.headers.authorization !== `Bearer ${token}`) throw new Refusal(401, 'Authentication required');
  if (request.method === 'POST' && request.url === '/reset') return store.reset();
  const method = request.url.startsWith(PATH) ? request.url.slice(PATH.length) : undefined;
  if (request.method !== 'POST' || !METHODS.includes(method)) throw new Refusal(404, `No such method: ${request.method} ${request.url}`);
  let args;
  try {
    ({args} = JSON.parse(await readBody(request)));
  } catch (error) {
    if (error instanceof Refusal) throw error;
  }
  if (!Array.isArray(args)) throw new Refusal(400, 'Expected a JSON body {"args": […]}');
  return store[method](...args);
}

/**
 * A server that is not listening yet.
 *
 * @param {{token?: string, seed?: boolean}} options `token`: required as bearer token; `seed`: start,
 *   and start again at `/reset`, with the data of `results-data.json`.
 */
export async function createReferenceServer({token, seed = false} = {}) {
  const {prefixes, shapes} = readJson('shapes.json');
  Prefix.load(prefixes);
  const store = new Store(contractCatalog(shapes), seed ? readJson('results-data.json').creates : []);
  await store.reset();
  return createServer(async (request, response) => {
    let [status, body] = [200, undefined];
    try {
      body = toJson(await answer(store, token, request));
    } catch (error) {
      const refusal = refusalOf(error);
      status = refusal.status;
      body = toJson({error: refusal.message, ...(refusal.code && {code: refusal.code})});
    }
    response.writeHead(status, {'content-type': 'application/json; charset=utf-8'});
    response.end(body);
  });
}

/** Listen on this machine only; resolves the address. */
export const listen = (server, port = 0) =>
  new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve(`http://127.0.0.1:${server.address().port}`));
  });

async function main() {
  const {values} = parseArgs({
    options: {
      port: {type: 'string', default: '0'},
      token: {type: 'string'},
      seed: {type: 'boolean', default: false},
      'until-stdin-closes': {type: 'boolean', default: false},
    },
  });
  const server = await createReferenceServer(values);
  console.log(await listen(server, Number(values.port)));
  if (values['until-stdin-closes']) process.stdin.resume().once('end', () => process.exit(0));
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
