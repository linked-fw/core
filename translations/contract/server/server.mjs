/**
 * The reference server: a store of core behind the protocol of a data server, so that the libraries
 * of all languages, and their example apps, can run against one and the same store. For tests only;
 * see README.md.
 *
 *     node server.mjs --port 0 --token secret --seed
 *     node server.mjs --shapes app-shapes.json --data app-data.ttl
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
import {isGraphQueryError, parseGraphQuery} from '@_linked/core/queries/graphQuery';
import {assertQuerySupported} from '@_linked/core/queries/queryDispatch';
import {readKindOf, readKindOfJSON} from '@_linked/core/queries/readQuery';
import {ClassAxioms} from '@_linked/core/shapes/ClassAxioms';
import {fromWire} from '@_linked/core/shapes/nodeShapeWire';
import {SparqlDataset} from '@_linked/core/sparql/SparqlDataset';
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

/** A node shape in its wire form, with each date as `{"@date"}`, as data. */
function shapeOf({propertyShapes = [], ...shape}) {
  const untag = (value) => {
    if (Array.isArray(value)) return value.map(untag);
    return value && typeof value === 'object' && '@date' in value ? new Date(value['@date']) : value;
  };
  return fromWire({
    ...shape,
    propertyShapes: propertyShapes.map((property) =>
      Object.fromEntries(Object.entries(property).map(([key, value]) => [key, untag(value)])),
    ),
  });
}

/** The shapes of the contract and, before one with the same IRI, those of the app; and the one an ontology sync tries out the class hierarchy with, which is no built-in shape. */
function catalogOf(contractShapes, appShapes) {
  const given = new Set(appShapes.map(({id}) => id));
  const contract = contractShapes
    .filter(({id, builtIn}) => !builtIn && !given.has(id))
    .map(({name, package: _package, ts, labels, ...shape}) => shapeOf({...shape, label: name}));
  return ShapeCatalog.from([ClassAxioms.shape, ...contract, ...appShapes.map(shapeOf)]);
}

const SUBCLASS_OF = 'http://www.w3.org/2000/01/rdf-schema#subClassOf';
const SUPER = `{ ?class <${SUBCLASS_OF}>+ ?super } UNION { GRAPH ?any { ?class <${SUBCLASS_OF}>+ ?super } } FILTER(isIRI(?super))`;

/** Core's SPARQL store on an engine in this process. Like the stores core expects, it finds the instances of subclasses. */
class SparqlStore extends SparqlDataset {
  /** @param {typeof import('oxigraph')} engine */
  constructor(engine, turtle) {
    super();
    this.engine = engine;
    this.store = new engine.Store();
    if (turtle) this.store.load(turtle, {format: 'text/turtle'});
    this.infer();
  }

  /** Give each node the classes above its own, where some triple says that a class has one. */
  infer() {
    if (this.store.match(null, this.engine.namedNode(SUBCLASS_OF), null, null).length === 0) return;
    // A path stays within one graph, so a chain through several takes more rounds.
    for (let before = -1; before !== this.store.size; ) {
      before = this.store.size;
      this.store.update(`INSERT { ?x a ?super } WHERE { ?x a ?class . ${SUPER} }`);
      this.store.update(`INSERT { GRAPH ?g { ?x a ?super } } WHERE { GRAPH ?g { ?x a ?class } ${SUPER} }`);
    }
  }

  async executeSparqlSelect(sparql) {
    return JSON.parse(this.store.query(sparql, {results_format: 'json'}));
  }

  async executeSparqlUpdate(sparql) {
    this.store.update(sparql);
    this.infer();
  }
}

/** Makes an empty store, or one with the data of an app. */
async function storeMaker(kind, turtle) {
  if (kind === 'sparql') {
    const {default: engine} = await import('oxigraph');
    return () => new SparqlStore(engine, turtle);
  }
  if (kind !== 'memory') throw new Error(`There is no store '${kind}': 'sparql' or 'memory'.`);
  if (turtle) throw new Error("The store 'memory' does not read Turtle.");
  // The id is part of that of a transaction, so one from before a reset is not taken for a new one.
  let made = 0;
  return () => new InMemoryDataset({id: `reference-${++made}`});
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

const GRAPH_REFUSALS = {
  'unsupported-query-kind': 501,
  'graph-name-read-only': 400,
  'graph-not-registered': 409,
  'graph-exists': 409,
  'graph-not-routed': 400,
};

/** The same status and code for a failure as the data server of `@_linked/server`. */
function refusalOf(error) {
  if (error instanceof Refusal) return error;
  if (isGraphQueryError(error)) return new Refusal(GRAPH_REFUSALS[error.code] ?? 400, error.message, error.code);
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
  constructor(make, catalog, seed) {
    this.make = make;
    this.catalog = catalog;
    this.seed = seed;
  }

  get transactions() {
    return this.dataset.supports.includes('transactions');
  }

  async reset() {
    this.dataset = this.make();
    for (const wire of this.seed) await this.dataset.createQuery(decode(JSON.parse(wire), this.catalog));
  }

  ping() {
    return {ok: true, supports: this.transactions ? ['transactions'] : []};
  }

  beginTransaction() {
    if (!this.transactions) throw new Refusal(501, 'This store has no transactions: start the server with --store memory', 'transactions-unsupported');
    return this.dataset.beginTransaction();
  }

  async commit(txId) {
    this.checkTxId(txId);
    this.refuseUnknown(txId);
    await this.dataset.commit(txId);
  }

  async rollback(txId) {
    this.checkTxId(txId);
    if (this.transactions) await this.dataset.rollback(txId);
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
    let query;
    try {
      query = parseGraphQuery(json);
    } catch (error) {
      if (isGraphQueryError(error)) throw error;
      throw new Refusal(400, 'Invalid graph query');
    }
    if (!this.dataset.graphQuery) throw new Refusal(501, 'This store has no named graphs', 'unsupported-query-kind');
    return this.dataset.graphQuery(query);
  }

  /** Without transactions, no id is one. */
  refuseUnknown(txId) {
    if (!this.transactions) throw new Refusal(409, `Transaction ${txId} is unknown`, 'transaction-unknown');
  }

  checkTxId(txId) {
    if (typeof txId !== 'string' || !txId) throw new Refusal(400, 'Expected a transaction id');
  }

  /** A query that fails ends its transaction. */
  async query(json, run) {
    try {
      if (typeof json?.txId === 'string') this.refuseUnknown(json.txId);
      return await run();
    } catch (error) {
      await this.abandon(json);
      throw error;
    }
  }

  async abandon(json) {
    if (this.transactions && typeof json?.txId === 'string') await this.dataset.rollback(json.txId);
  }
}

const METHODS = ['ping', 'beginTransaction', 'commit', 'rollback', 'readQuery', 'createQuery', 'updateQuery', 'deleteQuery', 'graphQuery'];

async function readBody(request) {
  const chunks = [];
  let size = 0;
  // Read to the end, also when it is too large: a client that sends everything first gets the answer.
  for await (const chunk of request) {
    size += chunk.length;
    if (size <= MAX_BODY) chunks.push(chunk);
  }
  if (size > MAX_BODY) throw new Refusal(413, 'The request is too large');
  return Buffer.concat(chunks).toString('utf8');
}

async function answer(store, token, request) {
  // Only a browser sends it. A page of any site can reach this address, also without the token a test may leave out.
  if (request.headers.origin !== undefined) throw new Refusal(403, 'This server is for tests, not for a browser');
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
 * @param {{token?: string, store?: 'sparql' | 'memory', seed?: boolean, shapes?: object[], data?: string}} options
 *   `token`: required as bearer token. `store`: core's SPARQL store on an engine in this process, or
 *   its `InMemoryDataset`, which has transactions and answers fewer queries. `shapes`: those of an
 *   app, in their wire form. The server starts, and starts again at `/reset`, with the data of
 *   `results-data.json` when `seed` is set, and with `data`, which is Turtle.
 */
export async function createReferenceServer({token, store: kind = 'sparql', seed = false, shapes: appShapes = [], data} = {}) {
  const {prefixes, shapes} = readJson('shapes.json');
  Prefix.load(prefixes);
  const store = new Store(await storeMaker(kind, data), catalogOf(shapes, appShapes), seed ? readJson('results-data.json').creates : []);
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
      store: {type: 'string', default: 'sparql'},
      seed: {type: 'boolean', default: false},
      shapes: {type: 'string'},
      data: {type: 'string'},
      'until-stdin-closes': {type: 'boolean', default: false},
    },
  });
  const shapes = values.shapes && JSON.parse(readFileSync(values.shapes, 'utf8'));
  if (shapes && !Array.isArray(shapes)) throw new Error(`${values.shapes} is not a list of node shapes.`);
  const data = values.data && readFileSync(values.data, 'utf8');
  const server = await createReferenceServer({...values, shapes, data});
  console.log(await listen(server, Number(values.port)));
  if (values['until-stdin-closes']) process.stdin.resume().once('end', () => process.exit(0));
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
