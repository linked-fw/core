/** The `routing` layer: which store a query goes to, what is refused before it is sent, and transactions over stores. */
import type {IDataset} from '../../interfaces/IDataset';
import {isGraphQueryKind} from '../../queries/graphQuery';
import {type QueryFeature} from '../../queries/queryFeatures';
import {isOutcomeUnknown} from '../../utils/outcomeUnknown';
import {UnresolvedContextError} from '../../queries/QueryContext';
import {resolveGraphQuery, resolveRead} from '../../queries/queryDispatch';
import {DraftGraph, NamedGraph, OntologyGraph} from '../../shapes/NamedGraph';
import {LinkedStorage} from '../../utils/LinkedStorage';
import type {Transaction} from '../../utils/Transaction';
import {Dog, Employee, Metric, Person, Pet} from '../query-fixtures';
import {type Corpus, decode, type Refusals, wireOf} from './decode';
import {givenTexts, keptError} from './errors';

const shapes = {Person, Employee, Pet, Dog, Metric, NamedGraph, OntologyGraph, DraftGraph};
export type RoutedShape = keyof typeof shapes;

/** An answer of a store, its failure (with `outcomeUnknown` when no clear answer came), or a query context without a value that keeps it from running the query. */
export type StoreAnswer = {value: unknown} | {fails: string; outcomeUnknown?: true} | {unset: string};

export type RoutingStep = {
  /** Answers of the stores, in the order they are asked; then the usual ones (see `usual`). */
  answers?: StoreAnswer[];
} & (
  | {do: 'default'; store: string | null}
  | {do: 'pin'; store: string; shapes: RoutedShape[]}
  | {do: 'unpin'; shape: RoutedShape}
  | {do: 'stores'}
  | {do: 'storeOf'; shape: RoutedShape}
  | {do: 'send'; query: string; to?: string; in?: string}
  | {do: 'begin' | 'commit' | 'rollback'; tx: string}
  | {do: 'nest'; tx: string}
  | {do: 'transaction'; tx: string; steps: RoutingStep[]; throws?: string}
);

export interface StoreSettings {
  supports: (QueryFeature | 'transactions')[];
  /** Methods it does not have. */
  without?: string[];
}

export interface RoutingCaseDefinition {
  id: string;
  title: string;
  stores: Record<string, StoreSettings>;
  steps: RoutingStep[];
  note?: string;
}

interface Sent {
  store: string;
  method: string;
  wire?: string;
  txId?: string;
  answer?: unknown;
  fails?: string;
  outcomeUnknown?: true;
  unset?: string;
}

type RoutingStepResult = RoutingStep & {
  sent: Sent[];
  value?: unknown;
  error?: Record<string, unknown>;
  /** How many warnings core gave. */
  warnings?: number;
  /** Of the transaction, after the step. */
  state?: string;
};

export interface RoutingCaseResult extends Omit<RoutingCaseDefinition, 'steps'> {
  steps: RoutingStepResult[];
}

const usual = (store: string, method: string, wire: string | undefined): unknown => {
  if (method === 'beginTransaction') return `tx-${store}`;
  if (method === 'commit' || method === 'rollback') return undefined;
  const {op, kind, graph, data, targetId, ids = []} = JSON.parse(wire);
  if (op === 'count') return 0;
  if (op === 'ask') return false;
  // The nodes the query names, which a library may check.
  if (op === 'delete') return {deleted: ids.map((id: string) => ({id})), count: ids.length};
  if (op === 'create' || op === 'update' || op === 'upsert') return {id: data.__id ?? targetId ?? 'linked://tmp/entities/p1'};
  return isGraphQueryKind(kind) ? {graph, changed: true} : [];
};

/** Core's select wraps a failure in a message with a stack trace; the failure itself is its cause. */
const describeError = (error: any, given: readonly string[]): Record<string, unknown> => {
  const wrapped = error.message.startsWith('Error while executing query: ') && error.cause;
  const {code} = wrapped || error;
  return {...keptError(wrapped || error, given), ...(code && {code}), ...(!wrapped && error.cause instanceof Error && {cause: keptError(error.cause, given)}), ...(isOutcomeUnknown(error) && {outcomeUnknown: true})};
};

class RoutingRun {
  private readonly stores: Record<string, IDataset>;
  private readonly transactions = new Map<string, Transaction>();
  private answers: StoreAnswer[] = [];
  private sent: Sent[] = [];
  private warnings = 0;

  constructor(settings: Record<string, StoreSettings>, private readonly corpus: Corpus, private readonly refusals: Refusals, private readonly texts: readonly string[]) {
    this.stores = Object.fromEntries(Object.entries(settings).map(([name, store]) => [name, this.store(name, store)]));
  }

  private store(name: string, {supports, without = []}: StoreSettings): IDataset {
    const ask = async (method: string, message: Partial<Sent>): Promise<any> => {
      const given = this.answers.shift();
      const entry: Sent = {store: name, method, ...message};
      this.sent.push(entry);
      if (given && 'fails' in given) {
        entry.fails = given.fails;
        if (given.outcomeUnknown) entry.outcomeUnknown = true;
        throw Object.assign(new Error(given.fails), given.outcomeUnknown && {outcomeUnknown: true});
      }
      if (given && 'unset' in given) {
        entry.unset = given.unset;
        throw new UnresolvedContextError(given.unset);
      }
      const answer = given ? (given as {value: unknown}).value : usual(name, method, message.wire);
      if (answer !== undefined) entry.answer = answer;
      return answer;
    };
    const query = (method: string) => (value: any) =>
      ask(method, {wire: JSON.stringify(typeof value.toJSON === 'function' ? value.toJSON() : value)});
    const store: Record<string, unknown> = {id: name, supports, beginTransaction: () => ask('beginTransaction', {})};
    for (const method of ['readQuery', 'createQuery', 'updateQuery', 'deleteQuery', 'graphQuery']) store[method] = query(method);
    for (const method of ['commit', 'rollback']) store[method] = (txId: string) => ask(method, {txId});
    for (const method of without) delete store[method];
    return store as unknown as IDataset;
  }

  private nameOf = (store: IDataset | undefined): string | null =>
    Object.keys(this.stores).find((name) => this.stores[name] === store) ?? null;

  private send(id: string, target: IDataset | Transaction | undefined): Promise<unknown> {
    const query = this.refusals.has(id) ? (this.refusals.get(id)() as any) : decode(wireOf(this.corpus, id));
    if (typeof query.exec === 'function') return query.exec(target);
    if (isGraphQueryKind(query.kind)) return target ? resolveGraphQuery(target as IDataset, query) : LinkedStorage.graphQuery(query);
    return target ? resolveRead(target as IDataset, query) : LinkedStorage.readQuery(query);
  }

  private async perform(step: RoutingStep, steps: RoutingStepResult[]): Promise<unknown> {
    switch (step.do) {
      case 'default':
        return LinkedStorage.setDefaultDataset(step.store === null ? undefined : this.stores[step.store]);
      case 'pin':
        return LinkedStorage.setDatasetForShapes(this.stores[step.store], step.shapes.map((name) => shapes[name]));
      case 'unpin':
        return LinkedStorage.unsetDatasetForShape(shapes[step.shape]);
      case 'stores':
        return [...LinkedStorage.getDatasets()].map(this.nameOf);
      case 'storeOf':
        return this.nameOf(LinkedStorage.getDatasetForShapeClass(shapes[step.shape]));
      case 'send':
        return this.send(step.query, step.in ? this.transactions.get(step.in) : step.to && this.stores[step.to] || undefined);
      case 'begin':
        this.transactions.set(step.tx, LinkedStorage.begin());
        return undefined;
      case 'nest':
        return this.transactions.get(step.tx).begin();
      case 'transaction':
        return LinkedStorage.transaction(async (tx) => {
          this.transactions.set(step.tx, tx);
          for (const inner of step.steps) steps.push(await this.step(inner));
          if (step.throws) throw new Error(step.throws);
          return 'done';
        });
      default:
        return this.transactions.get(step.tx)[step.do]();
    }
  }

  async step(step: RoutingStep): Promise<RoutingStepResult> {
    const outer = {answers: this.answers, sent: this.sent, warnings: this.warnings};
    const own = {answers: [...(step.answers ?? [])], sent: [] as Sent[], warnings: 0};
    Object.assign(this, own);
    const {answers: _, ...input} = step;
    const inner: RoutingStepResult[] = [];
    const outcome: {value?: unknown; error?: Record<string, unknown>} = {};
    try {
      const value = await this.perform(step, inner);
      if (value !== undefined) outcome.value = value;
    } catch (error) {
      outcome.error = describeError(error, this.texts);
    }
    const {warnings} = this;
    Object.assign(this, outer);
    if (own.answers.length > 0) throw new Error(`Answers nobody asked for: ${JSON.stringify(own.answers)}`);
    const tx = 'tx' in step ? step.tx : 'in' in step ? step.in : undefined;
    return {
      ...input,
      ...(step.do === 'transaction' && {steps: inner}),
      sent: own.sent,
      ...outcome,
      ...(warnings > 0 && {warnings}),
      ...(tx && {state: this.transactions.get(tx).state}),
    } as RoutingStepResult;
  }

  /** The texts about transactions; other notices of core appear once in a process. */
  note = (text: unknown): void => {
    if (/^\[linked\] (store .* transactions|This transaction|rolling back)/.test(String(text))) this.warnings++;
  };
}

const reset = (): void => {
  LinkedStorage.getShapeToDatasetMap().clear();
  LinkedStorage.setDefaultDataset(undefined);
};

/** Changes the process's router: install the recorder again afterwards. */
export async function runRoutingCase(id: string, definition: RoutingCaseDefinition, corpus: Corpus, refusals: Refusals): Promise<RoutingCaseResult> {
  const {title, stores, steps, note} = definition;
  const run = new RoutingRun(stores, corpus, refusals, givenTexts(steps));
  const {warn, error} = console;
  console.warn = console.error = run.note;
  reset();
  try {
    const results: RoutingStepResult[] = [];
    for (const step of steps) results.push(await run.step(step));
    return {id, title, stores, steps: results, ...(note && {note})};
  } finally {
    reset();
    Object.assign(console, {warn, error});
  }
}
