/** The `store` layer: a store that sends each query to a data server. */
import {type DataFeature, dataFeature} from '../define';
import type {Answer, StoreCaseDefinition, StoreStep, UserToken} from '../store';

const json = (value: unknown, status = 200): Answer => ({status, body: JSON.stringify(value)});
const text = (status: number, body: string, headers: Record<string, string> = {'content-type': 'text/plain'}): Answer => ({status, headers, body});

const PONG = json({ok: true, supports: ['transactions']});
const SELECT = 'select.fields/literal';
const ROWS = json([{id: 'linked://tmp/entities/p1', name: 'Semmy'}]);

const init = (...answers: Answer[]): StoreStep => ({call: 'init', answers});
const query = (id: string, ...answers: Answer[]): StoreStep => ({call: 'query', query: id, answers});
const begin = (...answers: Answer[]): StoreStep => ({call: 'beginTransaction', answers});
const commit = (id: string, ...answers: Answer[]): StoreStep => ({call: 'commit', args: [id], answers});
const rollback = (id: string, ...answers: Answer[]): StoreStep => ({call: 'rollback', args: [id], answers});

const BASE = {url: '{base}'};
const store = (
  id: string,
  title: string,
  steps: StoreStep[],
  {config = BASE, ...rest}: {config?: StoreCaseDefinition['config']; userToken?: UserToken; note?: string} = {},
): StoreCaseDefinition => ({id, title, config, ...rest, steps});

const TOKENS = {'x-linked-user-token': 'user-token', DPoP: 'proof'};
const created = json({id: 'linked://tmp/entities/p1', name: 'Semmy'});
const EMPTY: Answer = {status: 200, body: ''};
const CHOSEN_ID = json({error: 'Query not permitted: the server assigns the ids of new nodes'}, 403);
/** As the data server refuses a feature its store lacks. */
const unsupported = (feature: string): Answer =>
  json({error: `The store does not support ${feature}.`, code: 'unsupported-query-feature'}, 501);
const refusal = (code: string, status = 400): Answer => json({error: 'refused', code}, status);

/** A 5xx that something before the server gives. */
const NOT_THE_SERVER = [
  text(503, '<html><body>Service Unavailable</body></html>', {'content-type': 'text/html'}),
  text(500, 'Internal Server Error'),
  json({message: 'Service Unavailable'}, 503),
  {status: 520, body: ''},
];
const THE_SERVER = [json({error: 'busy'}, 503), json({error: 'internal server error'}, 500)];

/** One query, made once and sent for each set of values; without an answer nothing may be sent. */
const withContexts = (id: string, title: string, values: Record<string, string | null>[], name: string, answer?: Answer) =>
  store(
    id,
    title,
    values.map((contexts) => ({
      ...query(name, ...(answer ? [answer] : [])),
      contexts: Object.fromEntries(Object.entries(contexts).map(([key, node]) => [key, node && `linked://tmp/entities/${node}`])),
    })),
  );

export const storeFeatures: DataFeature<StoreCaseDefinition>[] = [
  dataFeature('store.methods', 'Every query and the request it makes', [
    store('select', 'a select', [query(SELECT, ROWS)]),
    store('count', 'a count', [query('count/where', json(3))]),
    store('ask', 'an ask', [query('ask/by-id', json(true))]),
    store('ask-shapeless', 'an ask without a shape', [query('ask/shapeless', json(false))]),
    store('create', 'a create', [query('create/literals', created)]),
    store('update', 'an update', [query('update/several', created)]),
    store('upsert', 'an upsert is an update', [query('upsert/one', created)]),
    store('delete', 'a delete', [query('delete/several', json({deleted: [{id: 'linked://tmp/entities/p1'}], count: 1}))]),
    store('delete-shapeless', 'a delete without a shape', [query('delete.shapeless/one', json({deleted: [], count: 0}))], {
      note: 'The store sends it. Core refuses it before, since the store does not list `shapelessDelete` (`routing.shapeless/delete-undeclared`).',
    }),
    store('graphs', 'a select of two graphs', [query('select.graphs/several', ROWS)]),
    store('unicode', 'a body in UTF-8', [query('values.strings/unicode', created)]),
    store('triples', 'a read of triples is refused unsent', [query('triples/node')]),
    store('terms', 'so is one of terms', [query('triples.terms/objects')]),
  ]),
  dataFeature('store.features', 'Grouping, `min` and `max`', [
    store('group-by', 'a grouped select, also before `init`', [query('group-by/count', json([{hobby: 'Chess', n: 2}, {hobby: null, n: 1}]))]),
    store('group-min-max', 'with the first and the last date of each group', [
      query('group-by/min-max', json([{hobby: 'Chess', first: {__dt: '1985-01-01T00:00:00.000Z'}, last: {__dt: '1990-05-17T08:30:00.250Z'}}])),
    ]),
    store('min-max', 'the smallest and the largest value of a node', [
      query('expr.aggregates/min-max', json([{id: 'linked://tmp/entities/m1', low: -0.25, high: 2.5}])),
    ]),
    store('where', '`max` in a condition', [query('expr.aggregates/where', json([]))]),
    store('transactions', '`ping` adds transactions and nothing else', [
      init(json({ok: true, supports: ['groupBy']})),
      query('group-by/count', json([])),
    ]),
    store('unsupported', 'the server refuses what its own store cannot do', [
      query('group-by/count', unsupported('groupBy')),
      query('expr.aggregates/where', unsupported('max')),
    ]),
  ]),
  dataFeature('store.graphs', 'Queries of whole graphs', [
    store('create', 'a create', [query('graph-queries/create', json({graph: 'https://example.org/g', changed: true}))]),
    store('patch', 'a patch', [query('graph-queries/patch-both', json({graph: 'https://example.org/g', changed: true}))]),
    store('replace', 'a replace', [query('graph-queries/replace', json({graph: 'https://example.org/g', changed: false}))]),
    store('drop', 'a drop', [query('graph-queries/drop', json({graph: 'https://example.org/g', changed: true}))]),
    store('refused', 'the codes that are a refusal of the graph query', [
      query('graph-queries/drop', refusal('graph-not-registered')),
      query('graph-queries/drop', refusal('graph-name-read-only')),
      query('graph-queries/create', refusal('graph-exists', 409)),
      query('graph-queries/drop', refusal('graph-not-routed')),
      query('graph-queries/drop', refusal('unsupported-query-kind', 501)),
    ]),
    store('no-method', '404 or 501 without a code: the server has no graph queries', [
      query('graph-queries/drop', text(404, 'Not Found')),
      query('graph-queries/drop', json({error: 'no such method'}, 501)),
    ]),
    store('other-code', 'another code is an ordinary error', [
      query('graph-queries/drop', refusal('other', 404)),
    ]),
    store('unauthorized', 'a refused token stays that', [query('graph-queries/drop', refusal('no-access', 403))]),
    store('failed', 'a failing server', [query('graph-queries/drop', json({error: 'internal server error'}, 500))]),
  ]),
  dataFeature('store.contexts', 'Query contexts: the server gets their values', [
    withContexts('subject', 'the subject: the IRI alone', [{user: 'p3'}], 'context/subject', json({id: 'linked://tmp/entities/p3', name: 'Jinx'})),
    withContexts('where', 'in a condition: a node', [{user: 'p3'}], 'context/where', ROWS),
    withContexts('where-some', 'in a quantifier', [{user: 'p3'}], 'context/where-some', ROWS),
    withContexts('one-of', 'in a list of nodes', [{user: 'p3'}], 'context/one-of', ROWS),
    withContexts('minus', 'in `minus`', [{user: 'p3'}], 'context/minus', ROWS),
    withContexts('inline-filter', 'in an inline filter', [{user: 'p3'}], 'context/inline-filter', json([])),
    withContexts('count', 'of a count', [{user: 'p3'}], 'count/context', json(1)),
    withContexts('update-target', 'the target of an update: the IRI alone', [{user: 'p3'}], 'context/update-target', json({id: 'linked://tmp/entities/p3', hobby: 'Chess'})),
    withContexts('update-value', 'a new value: a node', [{user: 'p3'}], 'context/update-value', created),
    withContexts('add', 'a member that is added', [{user: 'p3'}], 'context/add', created),
    withContexts('delete', 'the ids of a delete: the IRI alone', [{user: 'p3'}], 'context/delete', json({deleted: [{id: 'linked://tmp/entities/p3'}], count: 1})),
    withContexts('changed', 'the value of the moment it is sent', [{user: 'p3'}, {user: 'p4'}], 'context/where', ROWS),
    withContexts('unset', 'a read without a value is not sent: `null`, as it is not ready', [{}], 'context/subject'),
    withContexts('unset-where', 'also when it stands in a condition', [{}], 'context/where'),
    withContexts('unset-count', 'a count of the node: 0', [{}], 'count/context'),
    withContexts('unset-count-where', 'a count with it in the condition fails', [{}], 'count/context-where'),
    withContexts('unset-ask-where', 'and an ask', [{}], 'ask/context-where'),
    withContexts('unset-grouped', 'a grouped select is not ready', [{}], 'group-by/context'),
    withContexts('unset-update-target', 'a write without a value fails', [{}], 'context/update-target'),
    withContexts('unset-update-value', 'also for a value', [{}], 'context/update-value'),
    withContexts('unset-delete', 'and for a delete', [{}], 'context/delete'),
    withContexts('nobody', 'set to `null`, nobody: it ends in the caller, whatever the store does with a name that is not set', [{user: null}], 'context/subject'),
    withContexts('nobody-count', 'a count of nobody: 0', [{user: null}], 'count/context'),
    withContexts('nobody-delete', 'and a write fails', [{user: null}], 'context/delete'),
    withContexts('path', 'a property of a context: a path of the node', [{user: 'p3'}], 'context/path', ROWS),
    withContexts('path-unset', 'without a value: refused by the recorded build', [{}], 'context/path'),
  ]),
  dataFeature('store.config', 'Url and token', [
    store('path', 'a url with a path', [query(SELECT, ROWS)], {config: {url: '{base}/data/api'}}),
    store('slashes', 'slashes at the end are dropped', [query(SELECT, ROWS)], {config: {url: '{base}/data///'}}),
    store('spaces', 'so is white space around it', [query(SELECT, ROWS)], {config: {url: ' \t{base}/data/ \n'}}),
    store('empty', 'an empty url: nothing is sent, and it says so', [init(), query(SELECT), query('create/literals'), begin()], {config: {url: ''}}),
    store('blank', 'also when only spaces and slashes are left', [init()], {config: {url: ' // '}}),
    store('token', 'a token', [init(PONG), query(SELECT, ROWS)], {config: {url: '{base}', token: 'secret-1'}}),
    store('token-trimmed', 'white space around the token', [query(SELECT, ROWS)], {config: {url: '{base}', token: ' secret-1\n'}}),
    store('token-blank', 'an empty token is none', [query(SELECT, ROWS)], {config: {url: '{base}', token: '  '}}),
  ]),
  dataFeature('store.ping', '`init` asks the server whether it is there', [
    store('ping', 'the answer is the info, and lists transactions', [init(json({ok: true, dataset: 'main', supports: ['transactions']}))]),
    store('without-transactions', 'a server that holds none', [init(json({ok: true}))]),
    store('other-supports', 'only transactions are taken from the list', [init(json({ok: true, supports: ['groupBy', 'min']}))]),
    store('no-object', 'an answer that is no object is an empty info', [init(json(['ok']))]),
    store('null', 'also `null`', [init(json(null))]),
    store('once', 'a success is remembered', [init(PONG), init()]),
    store('together', 'two calls at once make one request', [{call: 'init', together: 2, answers: [PONG]}]),
    store('again', 'a failure is not', [init(json({error: 'starting'}, 503)), init(PONG), init()]),
    store('unauthorized', '401 and 403', [init(json({error: 'no token'}, 401)), init(json({error: 'wrong token', code: 'no-access'}, 403))]),
    store('unauthorized-text', '401 without JSON', [init(text(401, 'Unauthorized'))]),
    store('not-there', 'statuses that say nothing answers there', [404, 501, 502, 503, 504].map((status) => init(json({error: 'gone'}, status)))),
    store('failed', 'another status with JSON is an error of a server that is there', [init(json({error: 'internal server error'}, 500))]),
    store('failed-text', 'and without JSON it is no data server', [init(text(500, 'Oops'))]),
    store('no-json', 'a page instead of an answer', [init(text(200, '<html></html>', {'content-type': 'text/html'}))]),
    store('empty', 'an empty answer', [init({status: 200, body: ''})], {
      note: 'The message is that of any answer to `ping` without JSON; the other calls say "an empty body" (`store.answers/empty`). The kind of error counts, not the text.',
    }),
    store('no-server', 'nothing listens', [init(), query(SELECT)], {config: {url: '{closed}'}}),
    store('closed', 'the connection is cut', [init('closed')]),
  ]),
  dataFeature('store.answers', 'What becomes of an answer', [
    store('null', '`null` is a value', [query('select.target/string', json(null))]),
    store('empty', 'an empty body is no value', [query(SELECT, EMPTY), query('ask/by-id', EMPTY), query('update/several', {status: 204})], {
      note: 'Only `null` is no match. The write may have been carried out.',
    }),
    store('no-json', 'a body that is not JSON', [query(SELECT, text(200, 'ok'))]),
    store('content-type', 'the type of the answer does not matter', [query(SELECT, text(200, '[]'))]),
    store('created', 'every status of success', [query('create/literals', json({id: 'linked://tmp/entities/p1'}, 201))]),
    store('refused', 'a status with `error`', [query(SELECT, json({error: 'Invalid query'}, 400))]),
    store('code', 'a status with `error` and `code`', [query(SELECT, json({error: 'The transaction is gone', code: 'transaction-unknown'}, 409))]),
    store('text', 'a status with text', [query(SELECT, text(500, 'Oops'))]),
    store('nothing-said', 'a status without a body', [query(SELECT, {status: 500, body: ''})]),
    store('other-json', 'a status with other JSON', [query(SELECT, json({message: 'x', code: 7}, 400)), query(SELECT, json('no', 400))]),
    store('unauthorized', '401 and 403', [query(SELECT, json({error: 'no token'}, 401)), query('create/literals', json({error: 'read only', code: 'read-only'}, 403))]),
    store('chosen-id', 'the server refuses an id the client chose for a new node, also a nested one', [
      query('create/with-id', CHOSEN_ID),
      query('create.nested/id', CHOSEN_ID),
    ]),
    store('not-found', '404 and 503 are plain errors here', [query(SELECT, text(404, 'Not Found')), query(SELECT, json({error: 'busy'}, 503))]),
    store('redirect', 'a redirect is not followed', [query(SELECT, {status: 302, headers: {location: '{base}/elsewhere'}, body: ''})], {config: {url: '{base}', token: 'secret-1'}}),
    store('redirect-ping', 'nor from `init`', [init({status: 307, headers: {location: '{base}/elsewhere'}, body: ''})]),
    store('closed', 'the connection is cut: nothing is sent again', [query('create/literals', 'closed')]),
    store('closed-reused', 'a connection that served before is cut after the request: that one is not sent again either', [
      query(SELECT, ROWS),
      {...query('create/literals', 'closed'), reused: true},
      query(SELECT, ROWS),
      {...query(SELECT, 'closed'), reused: true},
    ], {note: 'The server has read the request, so it may have carried it out. Many HTTP clients send again on a connection they reused; turn that off.'}),
    store('closed-in-headers', 'the connection is cut within the headers of the answer', [query(SELECT, 'closed-in-headers'), query('create/literals', 'closed-in-headers')]),
    store('cut-off', 'the answer breaks off in its body: a write may have been carried out', [
      query(SELECT, {status: 200, body: '[{"id":', cut: true}),
      query('create/literals', {status: 200, body: '{"id":', cut: true}),
    ]),
    store('cut-off-status', 'also that of a failure, whatever its status', [query(SELECT, {status: 500, body: '{"error":', cut: true})]),
    store('cut-off-ping', 'and that of `ping`', [init({status: 200, body: '{"ok":', cut: true})]),
    store('date', 'a date is a date, at any depth', [
      query(SELECT, json([{id: 'linked://tmp/entities/p1', born: {__dt: '1990-05-17T08:30:00.250Z'}, friends: [{born: {__dt: '1985-01-01T00:00:00.000Z'}}]}])),
      query('update/several', json({birthDate: {updatedTo: [{__dt: '2020-01-01T00:00:00.000Z'}]}})),
    ]),
  ]),
  dataFeature('store.transactions', 'Transactions', [
    store('commit', 'begin, a query, commit', [init(PONG), begin(json('t-1')), query('transactions/create', created), commit('t-1', json(null))]),
    store('rollback', 'begin and roll back', [init(PONG), begin(json('t-1')), rollback('t-1', json(null))]),
    store('before-ping', 'before `init` the store does not list them, though it can', [begin(json('t-1'))]),
    store('no-id', 'an answer without an id', [begin(json(null)), begin(json('')), begin(json({txId: 't-1'}))]),
    store('commit-refused', 'a transaction the server does not know', [
      commit('t-1', json({error: 'Unknown transaction', code: 'transaction-unknown'}, 409)),
      commit('t-1', json({error: 'internal server error'}, 500)),
    ]),
    store('commit-lost', 'no answer to a commit', [commit('t-1', 'closed')], {note: 'The transaction may or may not be written; nothing is sent again.'}),
    store('commit-unknown', 'an answer to a commit that is not that of the server', [
      ...[text(502, 'Bad Gateway'), json({error: 'gateway timeout'}, 504), text(408, 'Request Timeout'), text(524, 'A timeout occurred'), text(200, '<html></html>', {'content-type': 'text/html'}), EMPTY].map(
        (answer) => commit('t-1', answer),
      ),
      commit('t-1', {status: 200, body: 'nul', cut: true}),
    ], {note: 'A gateway answered, or nobody did, so the server may have committed.'}),
    store('commit-page', 'any 5xx without the JSON of the server leaves a commit unknown; with it, it is a refusal', [
      ...NOT_THE_SERVER.map((answer) => commit('t-1', answer)),
      ...THE_SERVER.map((answer) => commit('t-1', answer)),
      commit('t-1', text(501, 'Not Implemented')),
    ], {note: 'The JSON of the server is an object with a text `error`. 502 and 504 are a gateway even with it (`store.transactions/commit-unknown`). 501 is a refusal even without it: the method is not there.'}),
    store('write-page', 'and so a write', [
      ...NOT_THE_SERVER.map((answer) => query('create/literals', answer)),
      query('update/several', NOT_THE_SERVER[0]),
      query('delete/several', NOT_THE_SERVER[0]),
      ...THE_SERVER.map((answer) => query('create/literals', answer)),
      query('create/literals', text(404, 'Not Found')),
      query('create/literals', text(501, 'Not Implemented')),
    ], {note: 'With `outcomeUnknown: false` it was not carried out.'}),
    store('graph-page', 'a query of a whole graph is a write', [
      query('graph-queries/drop', NOT_THE_SERVER[0]),
      query('graph-queries/drop', THE_SERVER[0]),
      query('graph-queries/drop', text(501, 'Not Implemented')),
    ], {note: '501 without a code says that the method is not there (`store.graphs/no-method`), so nothing was done.'}),
    store('write-unknown', 'a write outside a transaction that a gateway gave up on', [text(408, 'Request Timeout'), text(502, 'Bad Gateway'), json({error: 'gateway timeout'}, 504), text(524, 'A timeout occurred'), 'closed' as const].map(
      (answer) => query('create/literals', answer),
    ), {note: 'The write may have been carried out; nothing is sent again.'}),
  ]),
  dataFeature('store.user-token', 'The token of the signed-in user', [
    store('sent', 'the two headers go along, also with `ping`', [init(PONG), query(SELECT, ROWS)], {config: {url: '{base}', token: 'secret-1'}, userToken: {context: 'http', answers: TOKENS}}),
    store('none', 'nobody is signed in', [query(SELECT, ROWS)], {userToken: {context: 'http', answers: null}}),
    store('system', 'the application acts for itself', [query(SELECT, ROWS)], {userToken: {context: 'system', answers: TOKENS}}),
    store('off', 'forwarding is off', [query(SELECT, ROWS)], {config: {url: '{base}', forwardUserToken: false}, userToken: {context: 'http', answers: TOKENS}}),
    store('off-text', 'also as the text a configuration file may give', [query(SELECT, ROWS)], {config: {url: '{base}', forwardUserToken: 'false'}, userToken: {context: 'http', answers: TOKENS}}),
    store('incomplete', 'a token without a proof is not sent', [query(SELECT, ROWS)], {userToken: {context: 'http', answers: {'x-linked-user-token': 'user-token'}}}),
    store('fails', 'the hook fails: the query goes without the token', [query(SELECT, ROWS)], {userToken: {context: 'http', throws: true}}),
  ]),
];
