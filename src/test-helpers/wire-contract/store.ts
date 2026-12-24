/** The `store` layer: what the `RemoteDataset` of `@_linked/server` sends to a data server, and what it makes of each answer. */
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createServer, type IncomingMessage, type Server} from 'node:http';
import type {AddressInfo} from 'node:net';
import {setQueryContext, UnresolvedContextError} from '../../queries/QueryContext';
import {assertQuerySupported} from '../../queries/queryDispatch';
import {Person} from '../query-fixtures';
import {type Corpus, decode, methodOf, wireOf} from './decode';
import {given} from './results';

const PUBLISHED = 'src/test-helpers/wire-contract/published/';
/** The store the cases record: the build of `commit`, which has no release yet. `published/README.md` says how to take another. */
export const STORE_SOURCE = {
  package: '@_linked/server',
  version: '4.0.2',
  commit: '89c32300ca401713bd29c07e736c362934e0081f',
  file: 'lib/esm/shapes/quadstores/RemoteDataset.js',
  sha256: 'c62e3239aeb284409f655e8f7310b461e921df2d96eabfb1986a84b3a4f45e13',
};

/** Every file of `published/` that is a copy, with its hash. */
const COPIES = {
  'shapes/quadstores/RemoteDataset.js': STORE_SOURCE.sha256,
  'server-utils/JSONParser.js': '831cf503988fd24221da287c7ead9a7a16fbfb6ae1be6c3d6450e8d481a9ba6a',
  'server-utils/ServerCallError.js': '1bc11ef003cd8e111f79ebc10eae64b3676a0face5bf57b8354b29bbedb5debf',
};

/** What a store of a data server lists; every step of the cases is checked against it. */
export const STORE_SUPPORTS = {always: ['ask', 'groupBy', 'min', 'max'], whenListedByPing: ['transactions']} as const;

/** The headers the cases state. One that is not in a request must not be sent. */
export const STATED_HEADERS = ['content-type', 'accept', 'authorization', 'x-linked-user-token', 'dpop'];

/** What the server does with a request: an answer, `cut` when the connection ends after this much of the body, `'closed'`, a connection cut before one, or `'closed-in-headers'`, cut after the status and a part of the headers. */
export type Answer = {status: number; headers?: Record<string, string>; body?: string; cut?: true} | 'closed' | 'closed-in-headers';

export interface StoreStep {
  call: 'init' | 'query' | 'beginTransaction' | 'commit' | 'rollback';
  /** For `query`: the id of a `dsl` case. */
  query?: string;
  args?: string[];
  /** The query contexts that have a value when the query is sent, by name; the others have none. The query was made before. */
  contexts?: Record<string, string>;
  /** `init` called this often before the first answer. */
  together?: number;
  /** The request comes on the connection of the step before. */
  reused?: true;
  /**
   * A rule for libraries: the call fails, though core gives a value (`error`); after a commit, what the transaction
   * says of the store (`rolledBack`, or `unknown` where core says otherwise).
   */
  library?: 'error' | 'rolledBack' | 'unknown';
  answers: Answer[];
}

/** What the application says of the signed-in user when a request is made. */
export interface UserToken {
  /** A request of a user is being answered (`http`), or the application acts for itself. */
  context: 'http' | 'system';
  answers?: Record<string, unknown> | null;
  throws?: true;
}

export interface StoreCaseDefinition {
  id: string;
  title: string;
  config: {url: string; token?: string; forwardUserToken?: boolean | string};
  userToken?: UserToken;
  /** A rule the store of `STORE_SOURCE` does not follow yet: `fillContexts` stands in for it. */
  authored?: true;
  steps: StoreStep[];
  note?: string;
}

interface Exchange {
  request: {method: string; path: string; headers: Record<string, string>; body: string};
  answer: Answer;
}

interface StoreStepResult extends Omit<StoreStep, 'answers'> {
  exchanges: Exchange[];
  value?: unknown;
  /** The call succeeds and gives nothing, not even `null`. */
  nothing?: true;
  error?: Record<string, unknown>;
  /** After the step. */
  supports: string[];
}

export interface StoreCaseResult extends Omit<StoreCaseDefinition, 'steps'> {
  steps: StoreStepResult[];
}

const readBody = async (request: IncomingMessage): Promise<string> => {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString('utf8');
};

const listen = (server: Server): Promise<string> =>
  new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${(server.address() as AddressInfo).port}`)));

const close = (server: Server): Promise<void> =>
  new Promise((resolve) => {
    server.close(() => resolve());
    server.closeAllConnections();
  });

/** A server that answers what it is told and keeps what it was asked. */
class ScriptedServer {
  base = '';
  answers: Answer[] = [];
  exchanges: Exchange[] = [];
  /** The connection of the last request, and whether the one before came on it too. */
  private socket?: unknown;
  reused = false;
  private readonly server = createServer(async (request, response) => {
    const body = await readBody(request);
    this.reused = this.socket === request.socket;
    this.socket = request.socket;
    const answer = this.answers.shift();
    const headers = STATED_HEADERS.flatMap((name) => (request.headers[name] === undefined ? [] : [[name, String(request.headers[name])]]));
    this.exchanges.push({request: {method: request.method, path: request.url, headers: Object.fromEntries(headers), body}, answer});
    if (answer === undefined || answer === 'closed') return request.socket.destroy();
    if (answer === 'closed-in-headers') return request.socket.end('HTTP/1.1 200 OK\r\nContent-Type: applica');
    const headersOfAnswer = {'content-type': 'application/json', ...answer.headers};
    if (answer.cut) {
      response.writeHead(answer.status, {...headersOfAnswer, 'content-length': Buffer.byteLength(answer.body) + 100});
      response.write(answer.body, () => request.socket.end());
      return;
    }
    response.writeHead(answer.status, headersOfAnswer);
    response.end(answer.body ?? '');
  });

  async start(): Promise<this> {
    this.base = await listen(this.server);
    return this;
  }

  stop(): Promise<void> {
    return close(this.server);
  }
}

/** An address nothing listens on. */
async function closedAddress(): Promise<string> {
  const server = createServer();
  const address = await listen(server);
  await close(server);
  return address;
}

const CONTEXT_KEY = Symbol.for('@_linked/server-utils:callContext');
const TOKEN_KEY = Symbol.for('@_linked/auth:userTokenHeaders');

function installUserToken(userToken: UserToken | undefined): () => void {
  const shared = globalThis as Record<symbol, unknown>;
  if (userToken) {
    shared[CONTEXT_KEY] = {getStore: () => ({kind: userToken.context, request: {}})};
    shared[TOKEN_KEY] = async () => {
      if (userToken.throws) throw new Error('no token');
      return userToken.answers ?? undefined;
    };
  }
  return () => {
    delete shared[CONTEXT_KEY];
    delete shared[TOKEN_KEY];
  };
}

const describeError = (error: any): Record<string, unknown> => {
  const fields = ['url', 'status', 'code', 'detail', 'graph'].filter((key) => error[key] !== undefined).map((key) => [key, error[key]]);
  // Without a whole answer, the end of the message is what the runtime calls the failure.
  const [, start] = /^(RemoteDataset: (?:cannot reach the data server at .*|the answer of the data server at .* broke off) \(\w+\)): /.exec(error.message) ?? [];
  return {
    name: error.name,
    ...(start ? {messageStart: start} : {message: error.message}),
    ...Object.fromEntries(fields),
    ...(error.cause instanceof Error && {cause: {name: error.cause.name, status: (error.cause as {status?: number}).status}}),
  };
};

function checkSupports(id: string, supports: readonly string[]): void {
  const expected = [...STORE_SUPPORTS.always, ...STORE_SUPPORTS.whenListedByPing.filter((feature) => supports.includes(feature))];
  if ([...supports].sort().join() !== expected.sort().join()) throw new Error(`${id}: the store lists ${supports.join(', ')}, not what STORE_SUPPORTS says.`);
}

async function loadStore(): Promise<new (config: unknown) => any> {
  for (const [file, sha256] of Object.entries(COPIES)) {
    const hash = createHash('sha256').update(readFileSync(PUBLISHED + file)).digest('hex');
    if (hash !== sha256) throw new Error(`${PUBLISHED}${file} is not the copy whose hash is stated.`);
  }
  return (await import('./published/shapes/quadstores/RemoteDataset.js' as string)).RemoteDataset;
}

/** Where an envelope has room for an id alone, a filled in context is its IRI and no `{"@id"}`. */
const ID_KEYS = ['subject', 'subjects', 'targetId', 'ids'];

/** The envelope with the value of each query context in place of its name, which means nothing to a server. */
function fillContexts(envelope: Record<string, unknown>, contexts: Record<string, string>): Record<string, unknown> {
  const fill = (value: any, idOnly: boolean): unknown => {
    if (Array.isArray(value)) return value.map((item) => fill(item, idOnly));
    if (!value || typeof value !== 'object') return value;
    const name = value['@ctx'];
    if (typeof name === 'string') {
      if ('@path' in value) throw new Error(`A property of the query context "${name}" cannot be sent to a data server. Read its value first, and use that.`);
      if (contexts[name] === undefined) throw new UnresolvedContextError(name);
      return idOnly ? contexts[name] : {'@id': contexts[name]};
    }
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, fill(item, false)]));
  };
  return Object.fromEntries(Object.entries(envelope).map(([key, value]) => [key, fill(value, ID_KEYS.includes(key))]));
}

/** Run a query as an app does: `exec` decides what a read gives while a context has no value. */
async function sendWithContexts(store: any, wire: string, contexts: Record<string, string>): Promise<unknown> {
  const query = decode(wire);
  let refusal: unknown;
  const send = async (live: any) => {
    let filled: string;
    try {
      filled = JSON.stringify(fillContexts(live.toJSON(), contexts));
    } catch (error) {
      refusal = error;
      throw error;
    }
    return store[methodOf(filled)](decode(filled));
  };
  for (const [name, id] of Object.entries(contexts)) setQueryContext(name, {id}, Person);
  try {
    return await query.exec({supports: store.supports, readQuery: send, createQuery: send, updateQuery: send, deleteQuery: send});
  } catch (error) {
    // Core wraps the error of a read in a message with its stack.
    throw refusal ?? error;
  } finally {
    for (const name of Object.keys(contexts)) setQueryContext(name, null);
  }
}

export async function runStoreCase(id: string, definition: StoreCaseDefinition, corpus: Corpus): Promise<StoreCaseResult> {
  const RemoteDataset = await loadStore();
  const {title, config, userToken, authored, steps, note} = definition;
  const server = await new ScriptedServer().start();
  const closed = await closedAddress();
  const real = (text: string) => text.replaceAll('{base}', server.base).replaceAll('{closed}', closed);
  const portable = <T>(value: T): T =>
    value === undefined ? value : JSON.parse(JSON.stringify(value).replaceAll(server.base, '{base}').replaceAll(closed, '{closed}'));
  const removeUserToken = installUserToken(userToken);
  const {warn} = console;
  console.warn = () => {};
  try {
    const store = new RemoteDataset({...config, url: real(config.url)});
    const results: StoreStepResult[] = [];
    for (const {answers, ...step} of steps) {
      server.answers = answers.map((answer) => (typeof answer === 'string' ? answer : {...answer, ...(answer.headers && {headers: JSON.parse(real(JSON.stringify(answer.headers)))})}));
      server.exchanges = [];
      const result: StoreStepResult = {...step, exchanges: [], supports: []};
      // The client gives a connection back to its pool a moment after the answer.
      if (step.reused) await new Promise((resolve) => setTimeout(resolve, 50));
      const call = (): Promise<unknown> => {
        if (step.call !== 'query') return store[step.call](...(step.args ?? []));
        const wire = wireOf(corpus, step.query);
        if (step.contexts) return sendWithContexts(store, wire, step.contexts);
        const query = decode(wire);
        if (methodOf(wire) === 'readQuery' && !('kind' in JSON.parse(wire))) assertQuerySupported(store, query);
        return store[methodOf(wire)](query);
      };
      try {
        const [value] = await Promise.all(Array.from({length: step.together ?? 1}, call));
        if (value === undefined) result.nothing = true;
        else result.value = given(value);
      } catch (error) {
        result.error = describeError(error);
      }
      if (server.answers.length > 0) throw new Error(`${id} sent fewer requests than it has answers.`);
      if (server.exchanges.length !== answers.length) throw new Error(`${id} sent more requests than it has answers.`);
      if (step.reused && !server.reused) throw new Error(`${id} opened a new connection, so it does not show what it says.`);
      result.exchanges = server.exchanges;
      checkSupports(id, store.supports);
      result.supports = [...store.supports];
      results.push(portable(result));
    }
    return {id, title, config, ...(userToken && {userToken}), ...(authored && {authored}), steps: results, ...(note && {note})};
  } finally {
    console.warn = warn;
    removeUserToken();
    await server.stop();
  }
}
