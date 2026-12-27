/** Runs the cases: each gives the exact JSON core writes, or the error it refuses the input with. */
import {fromJSON} from '../../queries/fromJSON';
import {FieldSet} from '../../queries/FieldSet';
import {isGraphQueryKind, parseGraphQuery} from '../../queries/graphQuery';
import {setQueryContext} from '../../queries/QueryContext';
import {setQueryDispatch} from '../../queries/queryDispatch';
import {ALL_QUERY_FEATURES} from '../../queries/queryFeatures';
import {readKindOf} from '../../queries/readQuery';
import {parseTriplesQuery, parseTriplesTermsQuery} from '../../queries/triplesQuery';
import type {CaseDefinition} from './define';
import {type KeptError, keptError} from './errors';

/** The context names the cases set; cleared after each case. */
const CONTEXT_NAMES = ['user'];

export interface CaseResult {
  id: string;
  title: string;
  kind?: string;
  ts: string;
  wire?: string;
  /** What decoding and encoding again gives, when that is not `wire`. */
  reencoded?: string;
  /** Core cannot read its own output back. */
  undecodable?: true;
  error?: KeptError & {when: 'build' | 'serialize' | 'send'};
  /** Core's message, for `CASES.md` only. */
  reason?: string;
  note?: string;
  /** A library may leave the case out. */
  untyped?: true;
}

type Json = Record<string, unknown>;

/** The envelope of a query object, or a plain envelope (graph query, triples read) as it is. */
const envelopeOf = (query: unknown): unknown =>
  typeof (query as {toJSON?: unknown})?.toJSON === 'function' ? (query as {toJSON(): unknown}).toJSON() : query;

/** The kind of an envelope: its `kind`, else its `op`, else a select, else a FieldSet. */
export function kindOf(json: Json): string {
  if (typeof json.kind === 'string') return json.kind;
  if (typeof json.op === 'string') return json.op;
  return 'v' in json ? 'select' : 'fieldset';
}

function reencode(wire: string): string {
  const json = JSON.parse(wire);
  const kind = kindOf(json);
  if (isGraphQueryKind(kind)) return JSON.stringify(parseGraphQuery(json));
  if (kind === 'triples') return JSON.stringify(parseTriplesQuery(json));
  if (kind === 'triples_terms') return JSON.stringify(parseTriplesTermsQuery(json));
  if (kind === 'fieldset') return JSON.stringify(FieldSet.fromJSON(json).toJSON());
  return JSON.stringify(fromJSON(json).toJSON());
}

let sentEnvelopes: unknown[] = [];
const record = async (query: unknown, answer: unknown): Promise<any> => {
  sentEnvelopes.push(envelopeOf(query));
  return answer;
};

/** Answer every query with nothing, and keep what is sent. */
export function installRecorder(): void {
  setQueryDispatch({
    supports: [...ALL_QUERY_FEATURES, 'transactions', 'span'],
    readQuery: (query) => {
      const kind = readKindOf(query);
      return record(query, kind === 'count' ? 0 : kind === 'ask' ? false : []);
    },
    createQuery: (query) => record(query, {}),
    updateQuery: (query) => record(query, {}),
    deleteQuery: (query) => record(query, {deleted: [], count: 0}),
    graphQuery: (query) => record(query, {graph: query.graph, changed: false}),
  });
}

/** Errors of a mistake in a case or in core, not of a refusal. */
const MISTAKES = [TypeError, ReferenceError, RangeError, SyntaxError];

/** Run what a case holds; the stage tells where a refusal came from. */
async function evaluate(definition: CaseDefinition): Promise<{wire?: string; error?: CaseResult['error']; reason?: string}> {
  let when: CaseResult['error']['when'] = 'build';
  sentEnvelopes = [];
  try {
    const built = definition.run();
    if (definition.mode === 'wire') {
      when = 'serialize';
      return {wire: JSON.stringify(envelopeOf(built))};
    }
    if (typeof (built as {toJSON?: unknown})?.toJSON === 'function') {
      if (definition.mode === 'sent') throw new Error('The case gives a query, not the call that sends it.');
      when = 'serialize';
      return {wire: JSON.stringify(envelopeOf(built))};
    }
    when = 'send';
    await (built as PromiseLike<unknown>);
    if (sentEnvelopes.length > 1) throw new Error(`The call sent ${sentEnvelopes.length} queries, not one.`);
    return {wire: sentEnvelopes.length === 0 ? undefined : JSON.stringify(sentEnvelopes[0])};
  } catch (error) {
    if (MISTAKES.some((mistake) => error instanceof mistake)) throw error;
    return {error: {...keptError(error), when}, reason: (error as Error).message};
  }
}

export async function runCase(id: string, definition: CaseDefinition, ts: string): Promise<CaseResult> {
  if (ts === undefined) throw new Error(`The source of the case ${id} was not found.`);
  try {
    const {wire, error, reason} = await evaluate(definition);
    if (definition.mode === 'refused') {
      if (!error) throw new Error(`the case says \`refused\`, but core wrote ${wire ?? 'nothing'}`);
      return {id, title: definition.title, ts, error, reason, ...(definition.note && {note: definition.note})};
    }
    if (error) throw new Error(`the case says \`${definition.mode}\`, but core refused it (${error.when}): ${reason}`);
    if (wire === undefined) throw new Error('the call sent nothing');
    const result: CaseResult = {id, title: definition.title, kind: kindOf(JSON.parse(wire)), ts, wire};
    try {
      const again = reencode(wire);
      if (again !== wire) result.reencoded = again;
    } catch (error) {
      result.undecodable = true;
      result.reason = (error as Error).message;
    }
    if (definition.note) result.note = definition.note;
    if (definition.untyped) result.untyped = true;
    return result;
  } finally {
    for (const name of CONTEXT_NAMES) setQueryContext(name, undefined);
  }
}
