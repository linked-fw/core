import { packageName } from '../../package.js';
import { brandLinkedError } from '@_linked/core/utils/linkedError';
import { JSONParser } from '@_linked/server-utils/utils/JSONParser';
import { Server } from '@_linked/server-utils/utils/Server';
import { CONTEXT_REF_KEY, resolveContextId } from '@_linked/core/queries/ContextRef';
import { UnresolvedContextError } from '@_linked/core/queries/QueryContext';
import { readKindOf } from '@_linked/core/queries/readQuery';
import { GraphQueryError, isGraphQueryError, unsupportedGraphQuery, } from '@_linked/core/queries/graphQuery';
import { invalidateGraphRegistry, noteGraphQuery, readGraphRegistry, } from '@_linked/core/utils/graphRegistryCache';
import { graphs } from '@_linked/core/ontologies/graphs';
import { OntologyGraph, ShapesGraph } from '@_linked/core/shapes/NamedGraph';
/**
 * The header the url form sends the signed-in user's Solid-OIDC access token in, with a
 * `DPoP` proof for that request beside it. Both come from {@link USER_TOKEN_HEADERS_HOOK};
 * the data server verifies them and acts as that user. The bearer token still decides which
 * data the store reaches.
 */
export const USER_TOKEN_HEADER = 'x-linked-user-token';
/**
 * The `globalThis` key of the hook that answers the user token headers for a request:
 * `(request, {method, url}) => Promise<{'x-linked-user-token': string; DPoP: string} | undefined>`.
 * `@_linked/auth`'s backend installs it; read here instead of importing auth, so this store
 * stays browser-safe and free of auth.
 */
export const USER_TOKEN_HEADERS_HOOK = Symbol.for('@_linked/auth:userTokenHeaders');
// The store `@_linked/server-utils/utils/CallContext` keeps the call context in, shared on
// `globalThis` under this key. Read here instead of importing that module: it imports
// `node:async_hooks`, and this store also runs in the browser (the no-url form). In a browser,
// and in a server before any call ran, the key is unset and there is no context.
const CALL_CONTEXT_KEY = Symbol.for('@_linked/server-utils:callContext');
function currentCallContext() {
    const store = globalThis[CALL_CONTEXT_KEY];
    return typeof (store === null || store === void 0 ? void 0 : store.getStore) === 'function' ? store.getStore() : undefined;
}
let warnedUserTokenHook = false;
const warnUserTokenHook = (problem) => {
    if (warnedUserTokenHook)
        return;
    warnedUserTokenHook = true;
    console.warn(`RemoteDataset: the user token hook ${problem}; queries go without the user's token`);
};
/**
 * The user token headers for a request to `url`, made in the current call: the hook's
 * answer for the http context's request. Undefined in a system context (`runAsSystem`),
 * outside any call, without the hook, and when it answers nothing. A hook that throws or
 * answers something else than two non-empty strings sends nothing (one warning per process).
 */
async function userTokenHeadersFor(url) {
    const ctx = currentCallContext();
    if (!ctx || ctx.kind !== 'http' || !ctx.request)
        return undefined;
    const hook = globalThis[USER_TOKEN_HEADERS_HOOK];
    if (typeof hook !== 'function')
        return undefined;
    let answer;
    try {
        answer = await hook(ctx.request, { method: 'POST', url });
    }
    catch (_a) {
        warnUserTokenHook('failed');
        return undefined;
    }
    if (answer === undefined || answer === null)
        return undefined;
    const token = answer[USER_TOKEN_HEADER];
    const proof = answer.DPoP;
    if (typeof token !== 'string' || !token || typeof proof !== 'string' || !proof) {
        warnUserTokenHook('answered something else than a token and a proof');
        return undefined;
    }
    return { [USER_TOKEN_HEADER]: token, DPoP: proof };
}
/**
 * A failed call to the data server at `url`. `status` is the HTTP status (0 when no HTTP
 * answer came back); `code` and `detail` are the error body's `code` and `error` when the server
 * sent them.
 */
export class RemoteDatasetError extends Error {
    constructor(message, url, status, code, detail) {
        super(message);
        this.name = new.target.name;
        this.url = url;
        this.status = status;
        if (code !== undefined)
            this.code = code;
        if (detail !== undefined)
            this.detail = detail;
    }
}
/**
 * Nothing at `url` speaks the query wire: no HTTP answer, one that broke off before its body
 * ended, an empty url, or (on `ping`) an answer that is not the server's. A boot that gets this
 * should stop. A write that ends in this may have been carried out: only a read tells.
 */
export class RemoteDatasetUnreachableError extends RemoteDatasetError {
}
/** The data server answered 401 or 403: it refused this dataset's token. */
export class RemoteDatasetUnauthorizedError extends RemoteDatasetError {
}
// Branded, so `isLinkedError(err, RemoteDatasetUnreachableError)` from `@_linked/core` matches an
// error thrown by another copy of this module, where `instanceof` does not. See
// https://github.com/linked-fw/cli/blob/main/docs/architecture/shared-state-and-error-brands.md.
brandLinkedError(RemoteDatasetError, '@_linked/server', 'RemoteDatasetError');
brandLinkedError(RemoteDatasetUnreachableError, '@_linked/server', 'RemoteDatasetUnreachableError');
brandLinkedError(RemoteDatasetUnauthorizedError, '@_linked/server', 'RemoteDatasetUnauthorizedError');
/**
 * The code (with status 501) of a query that needs a feature (`groupBy`, `min`, `max`) the store
 * behind the data server does not declare in `supports`.
 */
export const UNSUPPORTED_QUERY_FEATURE = 'unsupported-query-feature';
/** The refusal codes a data server sends back for a graph query (`{error, code}`). */
const GRAPH_REFUSAL_CODES = new Set([
    'unsupported-query-kind',
    'graph-not-registered',
    'graph-name-read-only',
    'graph-exists',
    'graph-not-routed',
]);
/**
 * A failed graph query as the caller expects it: a {@link GraphQueryError} when the data server
 * refused it with one of the graph refusal codes, or when it has no graph method at all (404 or
 * 501 without any code: an older server or gateway), which reads as `unsupported-query-kind`
 * so the ontology sync falls back to the default graph. Anything else is passed on as is.
 */
function graphQueryFailure(err, query) {
    if (isGraphQueryError(err))
        return err;
    const code = err === null || err === void 0 ? void 0 : err.code;
    const message = err instanceof Error ? err.message : String(err);
    let refusal;
    if (typeof code === 'string' && GRAPH_REFUSAL_CODES.has(code)) {
        refusal = new GraphQueryError(code, message, query.graph);
    }
    else if (code === undefined) {
        const status = err === null || err === void 0 ? void 0 : err.status;
        if (status === 404 || status === 501)
            refusal = unsupportedGraphQuery(query, message);
    }
    if (!refusal)
        return err;
    refusal.cause = err;
    return refusal;
}
/** The places of an envelope that hold a node's bare IRI; everywhere else a node is `{"@id": iri}`. */
const IRI_PLACES = new Set(['subject', 'subjects', 'targetId', 'ids']);
/**
 * A query's DSL-JSON with every query-context reference (`{"@ctx": "user"}`) replaced by the node
 * the context stands for in this process, now, as a store called here resolves it when it lowers
 * the query. The data server refuses a reference: its contexts are its own, not the caller's.
 *
 * A context without a value throws core's `UnresolvedContextError`, so nothing is sent: a select
 * then answers `null` ("not ready"), a count, an ask and a write reject. A property read off a
 * context (`{"@ctx": …, "@path": …}`) has no form without the context, and is refused.
 *
 * Core writes a context without a value in `{remove}` or `.forAll` as `null`, without its name. Sent
 * on, the removal would do nothing and look done, so that is unresolved too.
 */
function withContextValues(json) {
    const known = (key, value) => {
        if (Array.isArray(value) && value.some((id) => id === null || id === undefined)) {
            throw new UnresolvedContextError(`<unknown, in ${key}>`);
        }
    };
    const fill = (value, bareIri) => {
        if (Array.isArray(value))
            return value.map((item) => fill(item, bareIri));
        if (!value || typeof value !== 'object')
            return value;
        if (Object.prototype.hasOwnProperty.call(value, CONTEXT_REF_KEY)) {
            const { [CONTEXT_REF_KEY]: name, '@path': path } = value;
            if (path !== undefined) {
                throw new Error(`RemoteDataset: this query reads "${path}" of the query context "${name}", which the data server ` +
                    'cannot do: its contexts are its own. Read the value first and use it in the query.');
            }
            const id = resolveContextId(name, true);
            return bareIri ? id : { '@id': id };
        }
        known('@remove', value['@remove']);
        return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, fill(item, false)]));
    };
    if (!json || typeof json !== 'object')
        return json;
    known('subjects', json.subjects);
    return Object.fromEntries(Object.entries(json).map(([key, item]) => [key, fill(item, IRI_PLACES.has(key))]));
}
/** The portable names a remote store expands from its own registry cache, with their record class. */
const REGISTRY_EXPANDED = new Map([
    [graphs.allOntologies, OntologyGraph.targetClass.id],
    [graphs.allShapes, ShapesGraph.targetClass.id],
]);
/** The features every query may use, whatever the server's stores hold (see `supports`). */
const SENT_FEATURES = Object.freeze(['ask', 'groupBy', 'min', 'max']);
let nextRegistryKey = 0;
/** On `ping`, these statuses mean nothing at that url serves the query wire. */
const PING_UNREACHABLE_STATUSES = new Set([404, 501, 502, 503, 504]);
/**
 * An {@link IDataset} whose queries are answered by a linked server.
 *
 * - **Without `url`** the server is this app's own backend: every query goes through
 *   `Server.call`'s package form (`/call/@_linked/server/<method>` with a body of `{args}`),
 *   and on a backend `Server`'s local shortcut answers it in process. This is the store a
 *   browser uses to talk to its backend.
 * - **With `url`** the server is a remote data server: every query posts
 *   `{"args": [query.toJSON()]}` to `{url}/call/@_linked/server/<method>` with the bearer
 *   `token`, through `fetch`, never through `Server` (whose local shortcut would answer the
 *   app's own provider) and never retried (a retried write could apply twice). `init()` asks
 *   the server's `ping` and throws {@link RemoteDatasetUnreachableError} or
 *   {@link RemoteDatasetUnauthorizedError} when it cannot be used.
 *
 * A store is not a Shape: it addresses the backend by package name, so nothing about the
 * store instance crosses the wire. Query routing is decided by the query's shape.
 *
 * `LinkedStorage.setDefaultDataset` calls `init()` without awaiting it, so a boot that must
 * fail loudly awaits `init()` itself first; a successful `init()` is memoized, and resolves
 * the ping body (also readable as `info`), so a boot can log which dataset the server serves.
 *
 * **Store transactions** (core's `LinkedStorage.begin()`): the store declares `'transactions'`
 * in `supports` only once the server's `ping` listed it (`supports: ['transactions']`), so a
 * server that does not hold them is never sent a txId; until then a transaction warns once and
 * runs its queries directly. `beginTransaction()`, `commit(txId)` and `rollback(txId)` post to
 * the methods of the same names, never retried; a query's txId rides inside its `toJSON()`. In
 * the no-url form `init()` asks the backend's `ping` for this alone (a failed one leaves
 * transactions off, and `init()` still resolves undefined).
 */
export class RemoteDataset {
    constructor(config) {
        /** Whether the url form sends {@link USER_TOKEN_HEADER}; see `RemoteDatasetConfig.forwardUserToken`. */
        this.forwardUserToken = true;
        /** Whether the server's last `ping` listed `'transactions'` in its `supports`. */
        this.serverHoldsTransactions = false;
        this.instanceRegistryKey = `remote-dataset:${nextRegistryKey++}`;
        this.warnedRegistryRead = false;
        if (!config)
            return;
        if (typeof config === 'string') {
            this.id = `${process.env.DATA_ROOT}/backend-api-store/${config}`;
            return;
        }
        if (typeof config.url === 'string') {
            this.url = config.url.trim().replace(/\/+$/, '');
            const token = typeof config.token === 'string' ? config.token.trim() : '';
            if (token)
                this.token = token;
        }
        if (config.forwardUserToken === false || config.forwardUserToken === 'false') {
            this.forwardUserToken = false;
        }
        if (config.id) {
            this.id = config.id;
            return;
        }
        if (config.name) {
            this.id = `${process.env.DATA_ROOT}/backend-api-store/${config.name}`;
        }
    }
    /**
     * The body of the last successful `ping` (see {@link init}); undefined before one, and
     * always in the no-url form.
     */
    get info() {
        return this.pingInfo;
    }
    /**
     * What the server is sent: asks, grouped selects, and min and max, always. Whether the store
     * behind it can run such a query, that server checks on the store the query routes to; it refuses
     * one it cannot with {@link UNSUPPORTED_QUERY_FEATURE}, never by leaving the feature out.
     * `'transactions'` only once the server's `ping` listed them. Not `'triples'`, `'triplesTerms'`
     * and `'shapelessDelete'`: the server has no access rule for a query without a shape, and answers
     * none.
     */
    get supports() {
        return this.serverHoldsTransactions ? [...SENT_FEATURES, 'transactions'] : SENT_FEATURES;
    }
    /** Begin a store transaction on the server; resolves its txId. */
    async beginTransaction() {
        var _a;
        const txId = await this.callMethod('beginTransaction', []);
        if (typeof txId !== 'string' || !txId) {
            throw new RemoteDatasetError(`RemoteDataset: the data server${this.url ? ` at ${this.url}` : ''} answered beginTransaction without a transaction id`, (_a = this.url) !== null && _a !== void 0 ? _a : '', 200);
        }
        return txId;
    }
    /** Commit the transaction `txId` on the server. */
    async commit(txId) {
        await this.callMethod('commit', [txId]);
    }
    /** Roll back the transaction `txId` on the server (an unknown one is a no-op there). */
    async rollback(txId) {
        await this.callMethod('rollback', [txId]);
    }
    /** Note what a `ping` body says of transactions. */
    notePing(body) {
        const supports = body && typeof body === 'object' ? body.supports : undefined;
        this.serverHoldsTransactions = Array.isArray(supports) && supports.includes('transactions');
    }
    /**
     * In the url form, asks the server's `ping` and resolves its body (also kept as
     * {@link info}); resolves undefined in the no-url form.
     */
    init() {
        var _a;
        if (this.url === undefined) {
            // Queries go to the app's own backend; its ping only says whether it holds transactions.
            (_a = this.initialized) !== null && _a !== void 0 ? _a : (this.initialized = this.callBackend('ping').then((body) => {
                this.notePing(body);
                return undefined;
            }, () => undefined));
            return this.initialized;
        }
        if (!this.initialized) {
            this.initialized = this.post('ping', []).then((body) => {
                this.notePing(body);
                const info = Object.freeze(body && typeof body === 'object' && !Array.isArray(body)
                    ? { ...body }
                    : {});
                this.pingInfo = info;
                return info;
            }, (err) => {
                // Not memoized: the next init() asks again.
                this.initialized = undefined;
                throw err;
            });
        }
        return this.initialized;
    }
    // Queries serialize to DSL-JSON for the wire: the live (closed) query can't cross a call
    // as-is, so we ship `toJSON()` and the server's generic provider rehydrates it with
    // `fromJSON()`. Query contexts are filled in on the way (see `withContextValues`).
    /**
     * A select, count or ask, posted to the server's one read method, `readQuery`; the server
     * tells the kinds apart by the DSL-JSON `op`. Triples and terms reads are not declared in
     * {@link supports} and are refused here, unsent (the server does not answer them).
     */
    async readQuery(query) {
        const kind = readKindOf(query);
        switch (kind) {
            case 'select':
            case 'count':
            case 'ask': {
                const live = query;
                return this.call('readQuery', await this.withReadGraphs(withContextValues(live.toJSON())));
            }
            case 'triples':
            case 'triples_terms':
                throw new Error(`RemoteDataset does not answer ${kind === 'triples' ? 'a triples' : 'a terms'} read: the data server's readQuery has none.`);
        }
    }
    async updateQuery(query) {
        return this.call('updateQuery', withContextValues(query.toJSON()));
    }
    async createQuery(query) {
        return this.call('createQuery', withContextValues(query.toJSON()));
    }
    async deleteQuery(query) {
        return this.call('deleteQuery', withContextValues(query.toJSON()));
    }
    /**
     * A whole-graph operation (`graph_create`, `graph_replace`, `graph_patch`, `graph_drop`): the
     * query is plain data, so it is sent as is, the same way and with the same headers as every
     * other query. On success this store's registry cache notes it in the same step (a create adds
     * the graph, a drop removes it), so its next `.from(graphs.allOntologies)` read sees the change.
     * A refusal rejects with a `GraphQueryError` (see `graphQueryFailure`): a server or gateway
     * without the method answers `unsupported-query-kind`.
     */
    async graphQuery(query) {
        let result;
        try {
            result = await this.call('graphQuery', query);
        }
        catch (err) {
            throw graphQueryFailure(err, query);
        }
        if (this.url !== undefined)
            noteGraphQuery(this.graphRegistryKey(), query);
        return result;
    }
    /**
     * The key this store's graph-registry cache is kept under: the data server's url and the
     * dataset it named in its `ping` answer (a gateway answers `{dataset}`), so stores of the
     * same dataset share one entry; else one key per instance. (`POST /admin/graph-registry-changed`
     * drops every entry of the process, whatever its key.)
     */
    graphRegistryKey() {
        var _a;
        const dataset = (_a = this.pingInfo) === null || _a === void 0 ? void 0 : _a.dataset;
        return typeof dataset === 'string' && dataset && this.url
            ? `${this.url}#${dataset}`
            : this.instanceRegistryKey;
    }
    /**
     * Drop the cached graph registry of `dataset` (default: this store's, see `graphRegistryKey`):
     * the next read that expands `graphs.allOntologies` re-reads it.
     */
    invalidateGraphRegistry(dataset) {
        invalidateGraphRegistry(dataset !== null && dataset !== void 0 ? dataset : this.graphRegistryKey());
    }
    /**
     * Read the data server's graph registry: the records of the ontology and shapes graphs, by
     * class, through the same query wire (the record shapes read the registry graph themselves).
     */
    async loadGraphRegistry() {
        const rows = [];
        const kinds = [OntologyGraph, ShapesGraph];
        const results = await Promise.all(kinds.map((kind) => kind.select().exec(this)));
        results.forEach((records, i) => {
            var _a;
            const recordClass = kinds[i].targetClass.id;
            for (const record of (_a = records) !== null && _a !== void 0 ? _a : []) {
                if (typeof (record === null || record === void 0 ? void 0 : record.id) === 'string' && record.id)
                    rows.push({ graph: record.id, recordClass });
            }
        });
        return rows;
    }
    /**
     * In the url form, expand `graphs.allOntologies` and `graphs.allShapes` in a read's `graphs`
     * from this store's registry cache (per dataset, updated by its own graph queries, dropped by a
     * pushed invalidation, re-read after 30 seconds), so the data server reads exactly the graphs
     * this process knows of. Other names (graph IRIs, `graphs.default`, `graphs.union`) go as they
     * are, for the data server's store to resolve. A name that expands to no graph is sent as is,
     * so the data server answers from its own registry; so is every name when the registry cannot
     * be read (the data server refused or failed the record selects), with one warning per store.
     * The no-url form sends `graphs` unchanged: the backend's store expands them.
     */
    async withReadGraphs(json) {
        if (this.url === undefined || !json || typeof json !== 'object')
            return json;
        const names = json.graphs;
        if (!Array.isArray(names) || !names.some((name) => REGISTRY_EXPANDED.has(name)))
            return json;
        let registry;
        try {
            registry = await readGraphRegistry(this.graphRegistryKey(), () => this.loadGraphRegistry());
        }
        catch (err) {
            if (!this.warnedRegistryRead) {
                this.warnedRegistryRead = true;
                console.warn(`RemoteDataset: could not read the graph registry at ${this.url}; reads send graph names unexpanded:`, err instanceof Error ? err.message : err);
            }
            return json;
        }
        const out = [];
        const add = (iri) => {
            if (!out.includes(iri))
                out.push(iri);
        };
        for (const name of names) {
            const recordClass = REGISTRY_EXPANDED.get(name);
            if (!recordClass) {
                add(name);
                continue;
            }
            const listed = [...registry].filter(([, classes]) => classes.has(recordClass)).map(([graph]) => graph);
            if (listed.length)
                listed.sort().forEach(add);
            else
                add(name);
        }
        return { ...json, graphs: out };
    }
    call(method, json) {
        return this.callMethod(method, [json]);
    }
    callMethod(method, args) {
        if (this.url === undefined)
            return this.callBackend(method, ...args);
        return this.post(method, args);
    }
    /**
     * Opts in to `rejectOnError`, so a failed call (HTTP error status, or no
     * provider on the backend) rejects with a `ServerCallError` carrying the
     * status and the server's message instead of reading as an empty result.
     * Whatever a successful call returns, `undefined` included, resolves as is.
     */
    callBackend(method, ...args) {
        // The PACKAGE form, not the shape form. It posts to
        // `/call/<packageName>/<method>` with a body of `{args}` only — no `shapeURI`,
        // no `instanceNode` — and the backend answers from this package's generic
        // provider without resolving or instantiating any Shape.
        return Server.call(packageName, { method, rejectOnError: true }, ...args);
    }
    /**
     * The url form: one POST to `{url}/call/@_linked/server/<method>`. Resolves the parsed
     * body (`null` is a valid result: a method that returned `undefined`), read with `JSONParser`,
     * the counterpart of the `JSONWriter` the server answers with, so a date is a `Date` as in the
     * no-url form. Messages name the url and the method, never the token.
     */
    async post(method, args) {
        var _a;
        const base = (_a = this.url) !== null && _a !== void 0 ? _a : '';
        if (!base) {
            throw new RemoteDatasetUnreachableError(`RemoteDataset: no data server url is set (the configured url is empty); cannot ${method}`, '', 0);
        }
        const target = `${base}/call/${packageName}/${method}`;
        const headers = {
            'Content-Type': 'application/json',
            Accept: 'application/json',
        };
        if (this.token)
            headers.Authorization = `Bearer ${this.token}`;
        if (this.forwardUserToken) {
            // a fresh proof for every request: never cached (each has its own `jti`)
            const userHeaders = await userTokenHeadersFor(target);
            if (userHeaders)
                Object.assign(headers, userHeaders);
        }
        let response;
        try {
            response = await globalThis.fetch(target, {
                method: 'POST',
                headers,
                body: JSON.stringify({ args }),
                // A redirect is an answer, never followed: the bearer and the user's token and proof
                // go to the data server at `url` and nowhere else.
                redirect: 'manual',
            });
        }
        catch (err) {
            const cause = err instanceof Error ? err.message : String(err);
            throw new RemoteDatasetUnreachableError(`RemoteDataset: cannot reach the data server at ${base} (${method}): ${cause}`, base, 0);
        }
        let text;
        try {
            text = await response.text();
        }
        catch (err) {
            const cause = err instanceof Error ? err.message : String(err);
            throw new RemoteDatasetUnreachableError(`RemoteDataset: the answer of the data server at ${base} broke off (${method}): ${cause}`, base, 0);
        }
        let body = undefined;
        let isJson = false;
        if (text) {
            try {
                body = JSONParser.parse(text);
                isJson = true;
            }
            catch (_b) {
                body = text;
            }
        }
        if (response.ok) {
            if (isJson)
                return body;
            if (method === 'ping') {
                throw new RemoteDatasetUnreachableError(`RemoteDataset: the data server at ${base} answered ping with a body that is not JSON`, base, response.status);
            }
            // The server always answers JSON, `null` for nothing: an empty body is a lost answer, never
            // "no match" or "committed".
            throw new RemoteDatasetError(`RemoteDataset: the data server at ${base} answered ${method} with ${text ? 'a body that is not JSON' : 'an empty body'}`, base, response.status);
        }
        const record = body && typeof body === 'object' ? body : undefined;
        const code = typeof (record === null || record === void 0 ? void 0 : record.code) === 'string' ? record.code : undefined;
        const serverMessage = typeof (record === null || record === void 0 ? void 0 : record.error) === 'string' ? record.error : undefined;
        const detail = serverMessage !== undefined
            ? serverMessage
            : typeof body === 'string' && body
                ? body
                : response.statusText;
        const message = `RemoteDataset: the data server at ${base} answered ${method} with ${response.status}${code ? ` (${code})` : ''}${detail ? `: ${detail}` : ''}`;
        if (response.status === 401 || response.status === 403) {
            throw new RemoteDatasetUnauthorizedError(message, base, response.status, code, serverMessage);
        }
        if (method === 'ping' && (PING_UNREACHABLE_STATUSES.has(response.status) || !isJson)) {
            throw new RemoteDatasetUnreachableError(message, base, response.status, code, serverMessage);
        }
        throw new RemoteDatasetError(message, base, response.status, code, serverMessage);
    }
}
//# sourceMappingURL=RemoteDataset.js.map