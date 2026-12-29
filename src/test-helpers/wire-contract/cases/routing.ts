/** The `routing` layer: stores by shape, refusals before sending, and transactions. */
import {field} from './common';
import {type DataFeature, dataFeature} from '../define';
import type {RoutedShape, RoutingCaseDefinition, RoutingStep, StoreAnswer, StoreSettings} from '../routing';

const ALL: StoreSettings = {
  supports: ['groupBy', 'min', 'max', 'shapelessDelete', 'triplesPattern', 'ask', 'triples', 'triplesTerms', 'transactions'],
};
/** What the store of `@_linked/server` lists after `init`. */
/** As the store of a data server lists it. */
const REMOTE: StoreSettings = {supports: ['ask', 'groupBy', 'min', 'max', 'transactions']};
const NO_GROUPS: StoreSettings = {supports: ['ask', 'transactions']};
const PLAIN: StoreSettings = {supports: ['ask']};
const BARE: StoreSettings = {supports: []};

const setDefault = (store: string | null): RoutingStep => ({do: 'default', store});
const pin = (store: string, ...shapes: RoutedShape[]): RoutingStep => ({do: 'pin', store, shapes});
const unpin = (shape: RoutedShape): RoutingStep => ({do: 'unpin', shape});
const stores: RoutingStep = {do: 'stores'};
const storeOf = (shape: RoutedShape): RoutingStep => ({do: 'storeOf', shape});
const value = (answer: unknown): StoreAnswer => ({value: answer});
const unset = (context: string): StoreAnswer => ({unset: context});
const fails = (message: string): StoreAnswer => ({fails: message});
/** A failure without a clear answer: what was asked may have been done. */
const unclear = (message: string): StoreAnswer => ({fails: message, outcomeUnknown: true});
const answered = (answers: StoreAnswer[]) => (answers.length > 0 ? {answers} : {});
const send = (query: string, ...answers: StoreAnswer[]): RoutingStep => ({do: 'send', query, ...answered(answers)});
const sendTo = (to: string, query: string, ...answers: StoreAnswer[]): RoutingStep => ({do: 'send', query, to, ...answered(answers)});
const sendIn = (query: string, ...answers: StoreAnswer[]): RoutingStep => ({do: 'send', query, in: 'tx', ...answered(answers)});
const begin: RoutingStep = {do: 'begin', tx: 'tx'};
const commit = (...answers: StoreAnswer[]): RoutingStep => ({do: 'commit', tx: 'tx', ...answered(answers)});
const rollback = (...answers: StoreAnswer[]): RoutingStep => ({do: 'rollback', tx: 'tx', ...answered(answers)});

const one = {a: ALL};
const two = {a: ALL, b: ALL};
const routing = (id: string, title: string, known: Record<string, StoreSettings>, steps: RoutingStep[], note?: string): RoutingCaseDefinition =>
  ({id, title, stores: known, steps, ...(note && {note})});

const CAUGHT = 'The application catches the error and goes on.';
const PERSON = 'select.fields/literal';
const CREATE = 'create/with-id';
const UPDATE = 'update/several';
const METRIC = 'select.fields/every-datatype';
const [A, B] = ['A', 'B'].map((name) => field(name).id);
const both = [setDefault('a'), pin('b', 'Metric')];

export const routingFeatures: DataFeature<RoutingCaseDefinition>[] = [
  dataFeature('routing.shapes', 'The store of a shape', [
    routing('default', 'every query goes to the default store', one, [
      setDefault('a'), send(PERSON), send('count/shape', value(4)), send('ask/by-id', value(true)), send(CREATE), send(UPDATE), send('upsert/one'), send('delete/one'),
    ]),
    routing('no-store', 'without a store every query is refused', {}, [send(PERSON), send('ask/by-id'), send(CREATE), send('ask/shapeless'), send('delete.shapeless/one')]),
    routing('pin', 'a shape with a store of its own', two, [...both, send(METRIC), send(PERSON)]),
    routing('pin-without-default', 'without a default store the other shapes have none', two, [pin('b', 'Metric'), send(METRIC), send(PERSON)]),
    routing('writes', 'writes go to the same store', two, [setDefault('a'), pin('b', 'Person'), send(CREATE), send(UPDATE), send('delete/all'), send('count/shape', value(1)), send('ask/by-id', value(true))]),
    routing('inherited', 'a subclass goes where its superclass goes', two, [setDefault('a'), pin('b', 'Person'), storeOf('Employee'), storeOf('Person'), storeOf('Pet')]),
    routing('nearest', 'the nearest class counts', {a: ALL, b: ALL, c: ALL}, [setDefault('a'), pin('b', 'Person'), pin('c', 'Employee'), storeOf('Employee'), storeOf('Person')]),
    routing('not-upwards', 'a superclass does not go where its subclass goes', two, [setDefault('a'), pin('b', 'Employee'), storeOf('Employee'), storeOf('Person')]),
    routing('pin-again', 'the last store counts', two, [pin('a', 'Person'), pin('b', 'Person'), storeOf('Person'), stores]),
    routing('unpin', 'a shape loses its store', two, [setDefault('a'), pin('b', 'Person', 'Metric'), unpin('Person'), storeOf('Person'), storeOf('Metric'), stores]),
    routing('unpin-subclass', 'a subclass without a store of its own: nothing changes', two, [setDefault('a'), pin('b', 'Person'), unpin('Employee'), storeOf('Employee')]),
    routing('stores', 'all stores: the default first, then in the order of the shapes, each once', {a: ALL, b: ALL, c: ALL}, [
      stores, pin('b', 'Pet'), pin('c', 'Person'), pin('b', 'Metric'), setDefault('a'), stores, setDefault('c'), stores, setDefault(null), stores,
    ]),
    routing('relation', 'a relation to a shape of another store stays in the store of the query', two, [setDefault('a'), pin('b', 'Pet'), send('select.cast/subselect')]),
    routing('named', 'a query sent to a store goes there', two, [...both, sendTo('b', PERSON), sendTo('a', METRIC), sendTo('b', CREATE)]),
    routing('fails', 'an error of the store reaches the caller', one, [setDefault('a'), send(PERSON, fails('out of order')), send(CREATE, fails('out of order')), send('ask/by-id', fails('out of order')), send('count/shape', fails('out of order'))]),
    routing('nobody', 'a query about nobody is not sent', one, [setDefault('a'), send('select.target/null'), send('count/nobody'), send('select.target/several-none'), send('count/nobody-list'), send('ask/nobody-list')]),
  ]),
  dataFeature('routing.shapeless', 'Queries without a shape', [
    routing('ask', 'an ask with one store', one, [setDefault('a'), send('ask/shapeless', value(true))]),
    routing('ask-first', 'with several the first yes ends it', {a: ALL, b: ALL, c: ALL}, [setDefault('a'), pin('b', 'Person'), pin('c', 'Metric'), send('ask/shapeless', value(false), value(true))]),
    routing('ask-none', 'no from all: each is asked once', two, [setDefault('a'), pin('b', 'Person', 'Metric'), send('ask/shapeless', value(false), value(false))]),
    routing('ask-order', 'the default store is first, whenever it was set', two, [pin('b', 'Person'), setDefault('a'), send('ask/shapeless', value(true))]),
    routing('ask-fails', 'an error is not a no', two, [...both, send('ask/shapeless', fails('out of order')), send('ask/shapeless', value(false), fails('out of order'))]),
    routing('ask-undeclared', 'a store without `ask` cannot be asked', {a: ALL, b: BARE}, [...both, send('ask/shapeless', value(false)), send('ask/shapeless', value(true))]),
    routing('ask-named', 'an ask to one store', two, [...both, sendTo('b', 'ask/shapeless', value(true))]),
    routing('delete', 'a delete with one store', one, [setDefault('a'), pin('a', 'Person'), send('delete.shapeless/several')]),
    routing('delete-several', 'with several it is refused', two, [...both, send('delete.shapeless/one')]),
    routing('delete-named', 'unless it names the store', two, [...both, sendTo('b', 'delete.shapeless/one')]),
    routing('delete-undeclared', 'a store without `shapelessDelete`', {a: REMOTE}, [setDefault('a'), send('delete.shapeless/one'), sendTo('a', 'delete.shapeless/one')]),
  ]),
  dataFeature('routing.features', 'What a store must list before it is sent', [
    routing('group-by', '`groupBy`', {a: PLAIN, b: {supports: ['groupBy']}}, [setDefault('a'), send('group-by/count'), sendTo('b', 'group-by/count')]),
    routing('min-max', '`min` and `max`', {a: {supports: ['groupBy']}, b: {supports: ['groupBy', 'min']}, c: ALL}, [
      sendTo('a', 'group-by/min-max'), sendTo('b', 'group-by/min-max'), sendTo('c', 'group-by/min-max'), sendTo('b', 'expr.aggregates/arithmetic'),
    ]),
    routing('remote', 'the store of a data server lists all three, always', {a: REMOTE}, [
      setDefault('a'), send('group-by/count'), send('group-by/min-max'), send('expr.aggregates/min-max'), send('expr.aggregates/where'),
    ]),
    routing('shared-nodes', '`sharedNodes`', {a: {supports: ['groupBy', 'min', 'max']}, b: {supports: ['sharedNodes']}}, [
      sendTo('a', 'select.shared-nodes/texts'), sendTo('b', 'select.shared-nodes/texts'), sendTo('b', 'select.shared-nodes/with-min'),
    ]),
    routing('extension', 'the name of an extension, for reads and writes', {a: ALL, b: {supports: [...ALL.supports, 'span']}}, [
      ...['a', 'b'].flatMap((store) => [
        sendTo(store, 'extensions.calls/condition'), sendTo(store, 'extensions.calls/count', ...(store === 'b' ? [value(1)] : [])), sendTo(store, 'extensions.calls/sort'),
        sendTo(store, 'extensions.calls/update'), sendTo(store, 'extensions.calls/delete'), sendTo(store, 'extensions.calls/create'),
      ]),
    ], 'A create that only holds a value of the extension needs nothing.'),
    routing('named', 'also for a store that is named', {a: PLAIN}, [sendTo('a', 'group-by/count')]),
    routing('baseline', 'the rest needs nothing', {a: BARE}, [setDefault('a'), send(PERSON), send('count/shape'), send(CREATE), send('select.size/two'), send('select.nested-paging/limit')]),
    routing('triples', '`triples`, and `triplesPattern` for a predicate or an object', {a: BARE, b: {supports: ['triples']}}, [
      sendTo('a', 'triples/node'), sendTo('b', 'triples/node'), sendTo('b', 'triples/to-node'), sendTo('b', 'triples.terms/objects'),
    ]),
    routing('one-of-two', 'of several stores each must list it, before the first is asked', {a: ALL, b: BARE}, [...both, send('triples/node'), send('triples.terms/objects')]),
  ]),
  dataFeature('routing.ask', 'Ask, and stores that do not know it', [
    routing('as-select', 'a store without `ask` gets a select of one', {a: BARE}, [
      setDefault('a'), send('ask/by-id', value([{id: 'linked://tmp/entities/p1'}])), send('ask/where', value([])), send('ask/where', value(null)), send('ask/by-id', value({id: 'linked://tmp/entities/p1'})),
    ]),
    routing('no-boolean', 'an answer that is no boolean is refused', one, [setDefault('a'), ...[1, null, 'true', []].map((answer) => send('ask/by-id', value(answer)))]),
  ]),
  dataFeature('routing.count', 'Answers to a count', [
    routing('numbers', 'a whole number from 0', one, [setDefault('a'), send('count/shape', value(0)), send('count/shape', value(12))]),
    routing('refused', 'anything else is refused', one, [setDefault('a'), ...[null, '3', -1, 1.5, true, [], [{count: 3}]].map((answer) => send('count/shape', value(answer)))]),
  ]),
  dataFeature('routing.triples', 'Triples and terms from several stores', [
    routing('node', 'the answers one after another', two, [...both, send('triples/node', value([{s: 'a'}]), value([{s: 'b'}]))], 'The triples are not real ones: the router does not look into them.'),
    routing('terms', 'each term once, in the order of the question', two, [...both, send('triples.terms/objects', value([B]), value([A, B])), send('triples.terms/objects', value([A, B]))], 'The second time the first store finds every term, so the second is not asked.'),
    routing('record-class', 'the triples of a graph go where the queries of that graph go', two, [setDefault('a'), pin('b', 'NamedGraph'), send('triples/graph')]),
  ]),
  dataFeature('routing.graphs', 'Queries of whole graphs', [
    routing('default', 'to the default store', one, [setDefault('a'), send('graph-queries/drop')]),
    routing('pinned', 'to the store of the class of the graph', two, [setDefault('a'), pin('b', 'OntologyGraph'), send('graph-queries/create'), send('graph-queries/drop')]),
    routing('inherited', '`NamedGraph` stands for all classes of graphs', two, [setDefault('a'), pin('b', 'NamedGraph'), send('graph-queries/drop')]),
    routing('no-method', 'a store without graph queries', {a: {...ALL, without: ['graphQuery']}}, [setDefault('a'), send('graph-queries/drop')]),
  ]),
  dataFeature('routing.transactions', 'Transactions', [
    routing('commit', 'the store hears of it with the first query', one, [setDefault('a'), begin, sendIn(CREATE), sendIn(PERSON), sendIn('count/shape'), sendIn('delete/one'), commit()]),
    routing('rollback', 'rolled back', one, [setDefault('a'), begin, sendIn(CREATE), rollback()]),
    routing('empty', 'without a query nothing is sent', one, [setDefault('a'), begin, commit()]),
    routing('own-id', 'a query with a transaction id of its own is refused; the transaction goes on', one, [setDefault('a'), begin, sendIn('transactions/create'), sendIn(CREATE)]),
    routing('two-stores', 'each store has its own, committed in the order they were reached', two, [...both, begin, sendIn(METRIC), sendIn(CREATE), sendIn(METRIC), commit()]),
    routing('unsupported', 'a store without transactions runs the queries at once', {a: PLAIN}, [setDefault('a'), begin, sendIn(CREATE), sendIn(UPDATE), rollback()], 'The warning appears once for each store. What was written stays.'),
    routing('unsupported-commit', 'a commit has nothing to send there', {a: PLAIN}, [setDefault('a'), begin, sendIn(CREATE), commit()]),
    routing('unsupported-reads', 'nothing was written there, so nothing is kept', {a: PLAIN}, [setDefault('a'), begin, sendIn(PERSON), rollback()]),
    routing('unsupported-fails', 'a failed query after a write there', {a: PLAIN}, [setDefault('a'), begin, sendIn(CREATE), sendIn(UPDATE, fails('out of order'))]),
    routing('unsupported-fails-first', 'the first write there is refused: nothing is kept', {a: PLAIN}, [setDefault('a'), begin, sendIn(CREATE, fails('out of order'))]),
    routing('unsupported-block', 'a function that throws after a write there', {a: PLAIN}, [
      setDefault('a'), {do: 'transaction', tx: 'tx', steps: [sendIn(CREATE)], throws: 'no'},
    ]),
    routing('mixed-rollback', 'one store rolls back, the other has kept its write', {a: PLAIN, b: ALL}, [...both, begin, sendIn(CREATE), sendIn(METRIC), rollback()]),
    routing('mixed-rollback-read', 'the store without transactions was only read', {a: ALL, b: PLAIN}, [...both, begin, sendIn(CREATE), sendIn(METRIC), rollback()]),
    routing('mixed-commit-fails', 'the commit of the other store fails', {a: PLAIN, b: ALL}, [...both, begin, sendIn(CREATE), sendIn(METRIC), commit(fails('conflict'))]),
    routing('mixed', 'one store with transactions and one without', {a: ALL, b: PLAIN}, [...both, begin, sendIn(CREATE), sendIn(METRIC), commit()]),
    routing('query-fails', 'a failed query rolls back in every store and ends the transaction', two, [
      ...both, begin, sendIn(CREATE), sendIn(METRIC, value('tx-b'), fails('out of order')), sendIn(CREATE), commit(), rollback(),
    ]),
    routing('refused-query', 'so does one that is refused before it is sent', {a: NO_GROUPS}, [setDefault('a'), begin, sendIn(CREATE), sendIn('group-by/count')]),
    routing('invalid-create', 'a create that is not valid ends it as well, though it never reaches the store', one, [
      setDefault('a'), begin, sendIn(CREATE), sendIn('validation.patterns/digits'), commit(), rollback(),
    ], CAUGHT),
    routing('invalid-update', 'an update that is not valid', one, [setDefault('a'), begin, sendIn(CREATE), sendIn('validation/min-inclusive'), sendIn(CREATE), commit()], CAUGHT),
    routing('invalid-delete', 'a delete without an id', one, [setDefault('a'), begin, sendIn(CREATE), sendIn('delete/none'), commit()], CAUGHT),
    routing('invalid-block', 'a function that goes on after a create that is not valid', one, [
      setDefault('a'), {do: 'transaction', tx: 'tx', steps: [sendIn(CREATE), sendIn('validation.patterns/digits')]},
    ], CAUGHT),
    routing('unset-context', 'the exception: a query context without a value; the transaction goes on', one, [
      setDefault('a'), begin, sendIn(CREATE), sendIn('context/update-value', unset('user')), sendIn('context/where', unset('user')), sendIn('context/remove-unset', unset('user')), sendIn(CREATE), commit(),
    ], '`unset`: the store cannot run the query, since that context has no value. The store of section 28 finds it before it sends.'),
    routing('begin-fails', 'the store cannot begin', one, [setDefault('a'), begin, sendIn(CREATE, fails('out of order')), commit()]),
    routing('begin-without-id', 'nor without an id', one, [setDefault('a'), begin, sendIn(CREATE, value(''))]),
    routing('commit-fails', 'the first store refuses the commit: all are rolled back', two, [...both, begin, sendIn(CREATE), sendIn(METRIC), commit(fails('conflict')), rollback()]),
    routing('commit-fails-later', 'a later store refuses it: the first keeps its writes', two, [...both, begin, sendIn(CREATE), sendIn(METRIC), commit(value(null), fails('conflict')), rollback()]),
    routing('commit-unknown', 'no clear answer to the commit: `unknown`, and a rollback does nothing', one, [
      setDefault('a'), begin, sendIn(CREATE), commit(unclear('no answer')), rollback(), sendIn(CREATE), commit(),
    ], 'The rollback that goes to the store proves nothing: one that committed ignores it.'),
    routing('commit-unknown-first', 'the stores after it are rolled back', two, [...both, begin, sendIn(CREATE), sendIn(METRIC), commit(unclear('no answer'))]),
    routing('commit-unknown-later', 'after another store has committed: `failed`, since something was kept', two, [...both, begin, sendIn(CREATE), sendIn(METRIC), commit(value(null), unclear('no answer'))]),
    routing('commit-unknown-kept', 'so it is when a store without transactions kept a write', {a: PLAIN, b: ALL}, [...both, begin, sendIn(CREATE), sendIn(METRIC), commit(unclear('no answer'))]),
    routing('block-unknown', 'a function whose commit got no clear answer', one, [
      setDefault('a'), {do: 'transaction', tx: 'tx', steps: [sendIn(CREATE)], answers: [unclear('no answer')]},
    ]),
    routing('query-unknown', 'a write in a store with transactions: rolled back, so its outcome is known', one, [setDefault('a'), begin, sendIn(CREATE, value('tx-a'), unclear('no answer'))]),
    routing('begin-unknown', 'so is a begin without a clear answer', one, [setDefault('a'), begin, sendIn(CREATE, unclear('no answer'))]),
    routing('block-query-unknown', 'and in a function', one, [setDefault('a'), {do: 'transaction', tx: 'tx', steps: [sendIn(CREATE, value('tx-a'), unclear('no answer'))]}]),
    routing('unsupported-unknown', 'a write in a store without transactions got no clear answer: it may have been kept', {a: PLAIN}, [setDefault('a'), begin, sendIn(CREATE, unclear('no answer')), rollback()]),
    routing('unsupported-unknown-later', 'after a write that was kept: `failed`, and the outcome is unknown', {a: PLAIN}, [setDefault('a'), begin, sendIn(CREATE), sendIn(UPDATE, unclear('no answer'))]),
    routing('unsupported-unknown-read', 'a read without a clear answer keeps nothing', {a: PLAIN}, [setDefault('a'), begin, sendIn(PERSON, unclear('no answer'))]),
    routing('unsupported-block-unknown', 'in a function', {a: PLAIN}, [setDefault('a'), {do: 'transaction', tx: 'tx', steps: [sendIn(CREATE, unclear('no answer'))]}]),
    routing('unsupported-block-throws', 'a function that catches it and throws an error of its own', {a: PLAIN}, [
      setDefault('a'), {do: 'transaction', tx: 'tx', steps: [sendIn(CREATE, unclear('no answer'))], throws: 'no'},
    ]),
    routing('block-outside-unknown', 'a write that a function sends outside its transaction may have been kept, though all else is rolled back', one, [
      setDefault('a'), {do: 'transaction', tx: 'tx', steps: [sendIn(CREATE), {do: 'send', query: UPDATE, answers: [unclear('no answer')]}], throws: 'no'},
    ], 'Here the function catches that error and throws its own. The flag belongs to the error of the write; had the function passed that one on, the call would have it.'),
    routing('nobody', 'a read of nobody reaches no store', one, [setDefault('a'), begin, sendIn('select.target/several-none'), sendIn('count/nobody'), commit()]),
    routing('rollback-fails', 'a store that cannot roll back is reported, not thrown', two, [...both, begin, sendIn(CREATE), sendIn(METRIC), rollback(fails('out of order'))]),
    routing('after-commit', 'after a commit it is over', one, [setDefault('a'), begin, sendIn(CREATE), commit(), sendIn(CREATE), commit(), rollback()]),
    routing('rollback-twice', 'a second rollback does nothing', one, [setDefault('a'), begin, sendIn(CREATE), rollback(), rollback(), sendIn(CREATE)]),
    routing('nested', 'a transaction in a transaction is refused', one, [setDefault('a'), begin, {do: 'nest', tx: 'tx'}]),
    routing('not-for', 'triples, terms and whole graphs are refused; the transaction goes on', one, [
      setDefault('a'), begin, sendIn('triples/node'), sendIn('triples.terms/objects'), sendIn('graph-queries/drop'), sendIn(CREATE),
    ]),
    routing('shapeless', 'without a shape: with one store', one, [setDefault('a'), begin, sendIn('ask/shapeless', value('tx-a'), value(true)), sendIn('delete.shapeless/one'), commit()]),
    routing('shapeless-two-stores', 'with two there is no store to run in', two, [...both, begin, sendIn(CREATE), sendIn('ask/shapeless')]),
    routing('block', 'a function: committed when it returns', one, [setDefault('a'), {do: 'transaction', tx: 'tx', steps: [sendIn(CREATE), sendIn(UPDATE)]}]),
    routing('block-throws', 'rolled back when it throws', one, [setDefault('a'), {do: 'transaction', tx: 'tx', steps: [sendIn(CREATE)], throws: 'no'}]),
    routing('block-failed', 'a function that goes on after a failed query', one, [setDefault('a'), {do: 'transaction', tx: 'tx', steps: [sendIn(CREATE, value('tx-a'), fails('out of order'))]}]),
    routing('block-ended', 'a function that ends it itself', one, [setDefault('a'), {do: 'transaction', tx: 'tx', steps: [sendIn(CREATE), rollback()]}]),
  ]),
];
