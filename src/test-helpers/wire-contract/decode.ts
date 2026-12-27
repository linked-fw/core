/** Queries by the id of their case in the `dsl` layer: the other layers send those, not new ones. */
import {fromJSON} from '../../queries/fromJSON';
import {isGraphQueryKind, parseGraphQuery} from '../../queries/graphQuery';
import {parseTriplesQuery, parseTriplesTermsQuery} from '../../queries/triplesQuery';
import type {CaseDefinition} from './define';
import type {CaseResult} from './run';

/** The envelope of each `dsl` case that writes one. */
export type Corpus = ReadonlyMap<string, string>;

export const corpusOf = (results: readonly CaseResult[]): Corpus =>
  new Map(results.flatMap(({id, wire}) => (wire === undefined ? [] : [[id, wire] as const])));

/** The queries core refuses when they are sent, by the id of their case in the `dsl` layer. */
export type Refusals = ReadonlyMap<string, () => unknown>;

export function refusalsOf(features: readonly {feature: {cases: readonly CaseDefinition[]}; results: readonly CaseResult[]}[]): Refusals {
  return new Map(
    features.flatMap(({feature, results}) =>
      results.flatMap(({id, error}) => (error?.when === 'serialize' ? [[id, feature.cases.find((one) => id.endsWith(`/${one.id}`)).run] as const] : [])),
    ),
  );
}

export function wireOf(corpus: Corpus, id: string): string {
  const wire = corpus.get(id);
  if (wire === undefined) throw new Error(`The wire contract has no query ${id}.`);
  return wire;
}

/** The query a server gets: the envelope, decoded. */
export function decode(wire: string): any {
  const json = JSON.parse(wire);
  if (isGraphQueryKind(json.kind)) return parseGraphQuery(json);
  if (json.kind === 'triples') return parseTriplesQuery(json);
  if (json.kind === 'triples_terms') return parseTriplesTermsQuery(json);
  return fromJSON(json);
}

/** The method of a store, and of a server, that takes a query. */
export function methodOf(wire: string): 'readQuery' | 'createQuery' | 'updateQuery' | 'deleteQuery' | 'graphQuery' {
  const {op, kind} = JSON.parse(wire);
  if (isGraphQueryKind(kind)) return 'graphQuery';
  if (op === 'create' || op === 'delete') return `${op}Query` as 'createQuery' | 'deleteQuery';
  if (op === 'update' || op === 'upsert') return 'updateQuery';
  return 'readQuery';
}

/** What a server answers for a result of core: as JSON, but a date as `{"__dt": "<ISO text>"}` (`JSONWriter` of `@_linked/server-utils` 2). */
export function serverJson(value: unknown): string {
  const convert = (v: unknown): unknown => {
    if (v instanceof Date) return {__dt: v.toISOString()};
    if (Array.isArray(v)) return v.map(convert);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([key, item]) => [key, convert(item)]));
    return v;
  };
  return JSON.stringify(value === undefined ? null : convert(value));
}

const unordered = (value: unknown, lists: readonly string[], sorted = false): unknown => {
  if (Array.isArray(value)) {
    const items = value.map((item) => unordered(item, lists));
    return sorted ? items : items.sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1));
  }
  if (!value || typeof value !== 'object') return value;
  const entries = Object.entries(value).map(([key, item]) => [key, unordered(item, lists, lists.includes(key))] as const);
  return Object.fromEntries(entries.sort(([a], [b]) => (a < b ? -1 : 1)));
};

/**
 * An answer of a server, as JSON, in one order: what two stores must agree on. Only the rows of a
 * sorted query and the members of `lists`, the labels of the properties that are an `rdf:List`,
 * keep the order they have.
 */
export function comparable(answer: string, wire: string, lists: readonly string[]): unknown {
  const {sortBy, groupOrderBy} = JSON.parse(wire);
  return unordered(JSON.parse(answer), lists, Boolean(sortBy || groupOrderBy));
}
