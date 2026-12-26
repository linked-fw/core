import {Store, namedNode, literal, quad, type Term} from 'oxigraph';
import {SparqlDataset} from '../sparql/SparqlDataset';
import type {SparqlBinding, SparqlQueryResults} from '../sparql/resultMapping';

const RDF_TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type';
const XSD = 'http://www.w3.org/2001/XMLSchema#';

/** A property value of a test node: a literal, a node, or several of them. */
export type Value = string | number | boolean | {id: string} | readonly (string | {id: string})[];

/** An in-process SPARQL engine as a dataset, so a test checks the rows a query answers. */
export class OxigraphStore extends SparqlDataset {
  readonly store = new Store();
  /** The SPARQL texts run, in order. */
  readonly queries: string[] = [];

  add(id: string, type: string, values: Record<string, Value>): this {
    this.store.add(quad(namedNode(id), namedNode(RDF_TYPE), namedNode(type)));
    for (const [property, value] of Object.entries(values)) {
      for (const one of Array.isArray(value) ? value : [value]) {
        const object = typeof one === 'object' ? namedNode(one.id)
          : typeof one === 'string' ? literal(one)
          : literal(String(one), namedNode(`${XSD}${typeof one === 'number' ? 'integer' : 'boolean'}`));
        this.store.add(quad(namedNode(id), namedNode(property), object));
      }
    }
    return this;
  }

  protected async executeSparqlSelect(sparql: string): Promise<SparqlQueryResults> {
    this.queries.push(sparql);
    const answer = this.store.query(sparql);
    if (typeof answer === 'boolean') return {head: {}, boolean: answer} as unknown as SparqlQueryResults;
    const bindings = (answer as Map<string, Term>[]).map((row) =>
      Object.fromEntries([...row].map(([name, term]) => [name, binding(term)])) as SparqlBinding);
    return {head: {vars: []}, results: {bindings}};
  }

  protected async executeSparqlUpdate(sparql: string): Promise<void> {
    this.queries.push(sparql);
    this.store.update(sparql);
  }
}

function binding(term: Term): SparqlBinding[string] {
  if (term.termType === 'NamedNode') return {type: 'uri', value: term.value};
  if (term.termType !== 'Literal') return {type: 'bnode', value: term.value};
  const datatype = term.datatype.value;
  return {type: 'literal', value: term.value, ...(datatype === `${XSD}string` ? {} : {datatype})};
}
