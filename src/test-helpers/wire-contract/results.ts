/**
 * The `results` layer: a query of the `dsl` layer, the JSON a server answers it with, and the typed
 * value a library gives. Core answers: `SparqlDataset` over a store in memory, then its result
 * mapping, then the server's JSON.
 */
import oxigraph from 'oxigraph';
import type {SparqlQueryResults} from '../../sparql/resultMapping';
import type {IDataset} from '../../interfaces/IDataset';
import {InMemoryDataset, InMemoryQueryRefusal} from '../../memory/InMemoryDataset';
import {SparqlDataset} from '../../sparql/SparqlDataset';
import {xsd} from '../../ontologies/xsd';
import {type Corpus, decode, methodOf, serverJson, wireOf} from './decode';

const TAG = '\u0001';
const plain = new Set<string>([xsd.string.id, xsd.boolean.id]);
/** The variable `mapSparqlCountResult` reads; a count is a number and nothing else. */
const COUNT = 'count';

/** `SparqlDataset` on a store in memory. With `tagged`, a literal is text that names its datatype. */
class MemoryStore extends SparqlDataset {
  tagged = false;
  private readonly store = new oxigraph.Store();

  protected async executeSparqlSelect(sparql: string): Promise<SparqlQueryResults> {
    const json = JSON.parse(this.store.query(sparql, {results_format: 'json'}) as unknown as string);
    if (this.tagged) {
      for (const binding of json.results?.bindings ?? []) {
        for (const [name, term] of Object.entries<{type: string; value: string; datatype?: string}>(binding)) {
          if (name === COUNT || term.type !== 'literal' || !term.datatype || plain.has(term.datatype)) continue;
          term.value = `${TAG}${term.datatype}${TAG}${term.value}`;
          delete term.datatype;
        }
      }
    }
    return json;
  }

  protected async executeSparqlUpdate(sparql: string): Promise<void> {
    this.store.update(sparql);
  }
}

const XSD = xsd._ontologyResource.id;
const literal = (datatype: string, value: string) => ({
  '@type': datatype.startsWith(XSD) ? `xsd:${datatype.slice(XSD.length)}` : datatype,
  '@value': value,
});

const entriesOf = (row: unknown, convert: (value: unknown, key: string) => unknown) =>
  Object.fromEntries(Object.entries(row as object).map(([key, value]) => [key, convert(value, key)]));

/** The answer with the datatype of each literal that JSON cannot hold: `{"@type": "xsd:date", "@value": "2020-01-01"}`. */
function typed(answer: unknown, tagged: unknown): unknown {
  if (typeof tagged === 'string' && tagged.startsWith(TAG)) {
    const datatype = tagged.split(TAG)[1];
    if (answer instanceof Date) return literal(datatype, answer.toISOString().slice(0, datatype === xsd.date.id ? 10 : undefined));
    return literal(datatype, String(answer));
  }
  if (Array.isArray(answer)) return answer.map((item, i) => typed(item, (tagged as unknown[])[i]));
  if (answer && typeof answer === 'object') return entriesOf(answer, (item, key) => typed(item, (tagged as object)[key]));
  if (answer !== tagged) throw new Error(`Two readings differ: ${JSON.stringify(answer)} and ${JSON.stringify(tagged)}.`);
  return answer;
}

/** A write answers with the values it was given, so a number is what the caller wrote. */
export function given(answer: unknown): unknown {
  if (answer instanceof Date) return literal(xsd.dateTime.id, answer.toISOString());
  if (Array.isArray(answer)) return answer.map(given);
  return answer && typeof answer === 'object' ? entriesOf(answer, given) : answer;
}

export interface ResultCaseDefinition {
  id: string;
  title: string;
  /** The id of a case of the `dsl` layer. */
  query: string;
  note?: string;
  /** An answer no store of core gives (as `text` when JavaScript cannot write it), and what the library does with it. */
  authored?: {answer?: unknown; text?: string; value?: unknown; misfit?: string};
}

export interface ResultCaseResult {
  id: string;
  title: string;
  query: string;
  /** The body of the server's answer, byte for byte. */
  answer: string;
  /** The typed value, unless the answer does not fit. */
  value?: unknown;
  /** The label of the field that does not fit; empty for the answer as a whole. */
  misfit?: string;
  /** The answer is made up: no store of core gives it. */
  authored?: true;
  /** The reference server answers this too, on the same data. */
  reference?: true;
  note?: string;
}

/** The queries that write the data all cases read. */
export type Seed = readonly string[];

async function seeded<Store extends Pick<IDataset, 'createQuery'>>(store: Store, seed: Seed): Promise<Store> {
  for (const wire of seed) await store.createQuery(decode(wire));
  return store;
}

const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** Rows nobody asked to sort, in an order that does not depend on the store. */
const settle = (rows: unknown, wire: string): unknown => {
  const {sortBy, groupOrderBy} = JSON.parse(wire);
  if (!Array.isArray(rows) || sortBy || groupOrderBy) return rows;
  return [...rows].sort((a, b) => compare(JSON.stringify(a.id ?? a), JSON.stringify(b.id ?? b)));
};

/** Everything in one order: what two stores must agree on when neither sorts. */
const unordered = (value: unknown): unknown =>
  Array.isArray(value)
    ? value.map(unordered).sort((a, b) => compare(JSON.stringify(a), JSON.stringify(b)))
    : value && typeof value === 'object'
      ? Object.fromEntries(Object.entries(entriesOf(value, unordered)).sort(([a], [b]) => compare(a, b)))
      : value;

/** The reference server can run on `InMemoryDataset` too: it answers as recorded, or refuses. */
async function checkInMemory(id: string, wire: string, seed: Seed, answer: string): Promise<void> {
  const store = await seeded(new InMemoryDataset(), seed);
  let own: unknown;
  try {
    own = await (store[methodOf(wire)] as (query: unknown) => Promise<unknown>)(decode(wire));
  } catch (error) {
    if (error instanceof InMemoryQueryRefusal) return;
    throw error;
  }
  const [a, b] = [serverJson(own), answer].map((json) => JSON.stringify(unordered(JSON.parse(json))));
  if (a !== b) throw new Error(`${id}: InMemoryDataset answers ${a}, SparqlDataset ${b}.`);
}

export async function runResultCase(id: string, definition: ResultCaseDefinition, corpus: Corpus, seed: Seed): Promise<ResultCaseResult> {
  const {title, query, note, authored} = definition;
  const wire = wireOf(corpus, query);
  const rest = note ? {note} : {};
  if (authored) {
    const {answer, text, ...outcome} = authored;
    return {id, title, query, answer: text ?? JSON.stringify(answer), ...outcome, authored: true, ...rest};
  }
  const {warn} = console;
  // An update that matches no node is said on the console, by each store.
  console.warn = () => {};
  try {
    const method = methodOf(wire);
    const store = await seeded(new MemoryStore(), seed);
    const run = async (tagged: boolean) => {
      store.tagged = tagged;
      return settle(await (store[method] as (query: unknown) => Promise<unknown>)(decode(wire)), wire);
    };
    const result = await run(false);
    const value = method === 'readQuery' ? typed(result, await run(true)) : given(result);
    const answer = serverJson(result);
    if (/_[0-9A-HJKMNP-TV-Z]{26}"/.test(answer)) throw new Error(`${id}: the store made an id, so the answer differs each time.`);
    await checkInMemory(id, wire, seed, answer);
    return {id, title, query, answer, value, reference: true, ...rest};
  } finally {
    console.warn = warn;
  }
}
