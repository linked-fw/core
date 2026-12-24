/** The `store` layer: what the published `RemoteDataset` sends to a data server, and what it makes of each answer. */
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createServer, type IncomingMessage, type Server} from 'node:http';
import type {AddressInfo} from 'node:net';
import {assertQuerySupported} from '../../queries/queryDispatch';
import type {QueryFeature} from '../../queries/queryFeatures';
import {type Corpus, decode, methodOf, wireOf} from './decode';

const FILE = 'src/test-helpers/wire-contract/published/shapes/quadstores/RemoteDataset.js';
/** The published store the cases record; `published/README.md` says how to take another. */
export const STORE_SOURCE = {
  package: '@_linked/server',
  version: '4.0.2',
  file: 'lib/esm/shapes/quadstores/RemoteDataset.js',
  sha256: '120cd3c6f4dc8338eeec890fd167e94f6f4ce1631bb33cb0bd604d65891f5cae',
};

/**
 * What a store of a data server lists. The copy in `published/` does not list grouping, `min` and `max` yet, so the
 * cases take the list from here until it is replaced.
 */
export const STORE_SUPPORTS = {always: ['ask', 'groupBy', 'min', 'max'], whenListedByPing: ['transactions']} as const;

/** The headers the cases state. One that is not in a request must not be sent. */
export const STATED_HEADERS = ['content-type', 'accept', 'authorization', 'x-linked-user-token', 'dpop'];

/** What the server does with a request: an answer, or `'closed'`, a connection cut before one. */
export type Answer = {status: number; headers?: Record<string, string>; body?: string} | 'closed';

export interface StoreStep {
  call: 'init' | 'query' | 'beginTransaction' | 'commit' | 'rollback';
  /** For `query`: the id of a `dsl` case. */
  query?: string;
  args?: string[];
  /** `init` called this often before the first answer. */
  together?: number;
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
  private readonly server = createServer(async (request, response) => {
    const body = await readBody(request);
    const answer = this.answers.shift();
    const headers = STATED_HEADERS.flatMap((name) => (request.headers[name] === undefined ? [] : [[name, String(request.headers[name])]]));
    this.exchanges.push({request: {method: request.method, path: request.url, headers: Object.fromEntries(headers), body}, answer});
    if (answer === undefined || answer === 'closed') return request.socket.destroy();
    response.writeHead(answer.status, {'content-type': 'application/json', ...answer.headers});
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
  const fields = ['url', 'status', 'code', 'graph'].filter((key) => error[key] !== undefined).map((key) => [key, error[key]]);
  // Without an answer, the end of the message is what the runtime calls the failure.
  const [, start] = /^(RemoteDataset: cannot reach the data server at .* \(\w+\)): /.exec(error.message) ?? [];
  return {
    name: error.name,
    ...(start ? {messageStart: start} : {message: error.message}),
    ...Object.fromEntries(fields),
    ...(error.cause instanceof Error && {cause: {name: error.cause.name, status: (error.cause as {status?: number}).status}}),
  };
};

const supportsOf = (published: readonly string[]): QueryFeature[] =>
  [...STORE_SUPPORTS.always, ...STORE_SUPPORTS.whenListedByPing.filter((feature) => published.includes(feature))];

async function loadStore(): Promise<new (config: unknown) => any> {
  const hash = createHash('sha256').update(readFileSync(FILE)).digest('hex');
  if (hash !== STORE_SOURCE.sha256) throw new Error(`${FILE} is not the file of ${STORE_SOURCE.package} ${STORE_SOURCE.version}.`);
  return (await import('./published/shapes/quadstores/RemoteDataset.js' as string)).RemoteDataset;
}

export async function runStoreCase(id: string, definition: StoreCaseDefinition, corpus: Corpus): Promise<StoreCaseResult> {
  const RemoteDataset = await loadStore();
  const {title, config, userToken, steps, note} = definition;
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
      server.answers = answers.map((answer) => (answer === 'closed' ? answer : {...answer, ...(answer.headers && {headers: JSON.parse(real(JSON.stringify(answer.headers)))})}));
      server.exchanges = [];
      const result: StoreStepResult = {...step, exchanges: [], supports: []};
      const call = (): Promise<unknown> => {
        if (step.call !== 'query') return store[step.call](...(step.args ?? []));
        const wire = wireOf(corpus, step.query);
        const query = decode(wire);
        if (methodOf(wire) === 'readQuery' && !('kind' in JSON.parse(wire))) assertQuerySupported({supports: supportsOf(store.supports)}, query);
        return store[methodOf(wire)](query);
      };
      try {
        const [value] = await Promise.all(Array.from({length: step.together ?? 1}, call));
        if (value === undefined) result.nothing = true;
        else result.value = value;
      } catch (error) {
        result.error = describeError(error);
      }
      if (server.answers.length > 0) throw new Error(`${id} sent fewer requests than it has answers.`);
      if (server.exchanges.length !== answers.length) throw new Error(`${id} sent more requests than it has answers.`);
      result.exchanges = server.exchanges;
      result.supports = supportsOf(store.supports);
      results.push(portable(result));
    }
    return {id, title, config, ...(userToken && {userToken}), steps: results, ...(note && {note})};
  } finally {
    console.warn = warn;
    removeUserToken();
    await server.stop();
  }
}
