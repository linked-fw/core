/** The vocabularies core ships as constants, the rule that names a term, `registerOntologies` and the prefix map. */
import {readdirSync} from 'node:fs';
import {findOntologyNameCollisions, ontologyIdentifier, RESERVED_IDENTIFIERS} from '@_linked/cli/utils/ontologyModules';
import '../../ontologies/index';
import * as linkedCore from '../../ontologies/linked-core';
import {graphs} from '../../ontologies/graphs';
import * as owl from '../../ontologies/owl';
import * as prov from '../../ontologies/prov';
import * as rdf from '../../ontologies/rdf';
import * as rdfs from '../../ontologies/rdfs';
import * as sd from '../../ontologies/sd';
import * as shacl from '../../ontologies/shacl';
import * as xsd from '../../ontologies/xsd';
import {getRegisteredOntologies, linkedPackage, type OntologyDeclaration, suggestedPrefixes} from '../../utils/Package';
import {Prefix, type PrefixMap, UnknownPrefixError} from '../../utils/Prefix';
import {type KeptError, keptError} from './errors';

const DIRECTORY = 'src/ontologies';
/** `index.ts` registers, `graphs.ts` holds graph names. */
const NO_VOCABULARY = ['graphs.ts', 'index.ts'];

/** Core registers only its own ontology; the prefixes of the others are the usual ones. */
const modules = {
  rdf: {module: rdf, prefix: 'rdf'},
  rdfs: {module: rdfs, prefix: 'rdfs'},
  xsd: {module: xsd, prefix: 'xsd'},
  shacl: {module: shacl, prefix: 'sh'},
  owl: {module: owl, prefix: 'owl'},
  prov: {module: prov, prefix: 'prov'},
  sd: {module: sd, prefix: 'sd'},
  'linked-core': {module: linkedCore, prefix: undefined},
} as const;

const isTerm = (value: unknown): value is {id: string} => typeof (value as {id?: unknown})?.id === 'string';

function describeVocabulary(file: string, module: object, usualPrefix: string | undefined): unknown {
  const terms = new Map<string, string>();
  const exported = Object.values(module).filter((value) => value && typeof value === 'object' && !isTerm(value));
  for (const source of [...exported, module]) {
    for (const [name, value] of Object.entries(source)) {
      if (name === '_ontologyResource' || !isTerm(value) || [...terms.values()].includes(value.id)) continue;
      terms.set(name, value.id);
    }
  }
  // The IRI of the ontology itself is no namespace: that of OWL has no `#`. The terms tell.
  const [namespace, ...others] = new Set([...terms.values()].map((iri) => iri.replace(/[^/#]*$/, '')));
  if (!namespace || others.length > 0) throw new Error(`${file} has no single namespace: ${[namespace, ...others].join(', ')}`);
  const registration = getRegisteredOntologies().find((one) => one.packageName === '@_linked/core' && one.namespace === namespace);
  return {
    name: registration?.name ?? file,
    namespace,
    suggestedPrefix: registration?.suggestedPrefix ?? usualPrefix,
    registered: registration !== undefined,
    terms: [...terms].map(([name, iri]) => ({name, iri})),
  };
}

export const vocabularyNames = (): string[] => {
  const files = readdirSync(DIRECTORY).filter((file) => !NO_VOCABULARY.includes(file)).map((file) => file.replace(/\.ts$/, ''));
  const unknown = files.filter((file) => !(file in modules));
  if (unknown.length > 0 || files.length !== Object.keys(modules).length) {
    throw new Error(`The vocabularies of ${DIRECTORY} and of the wire contract differ: ${unknown.join(', ') || 'one is gone'}.`);
  }
  return Object.keys(modules);
};

export function ontologiesDocument(): unknown {
  return {
    vocabularies: vocabularyNames().map((name) => {
      const {module, prefix} = modules[name as keyof typeof modules];
      return describeVocabulary(name, module, prefix);
    }),
    graphs: Object.entries(graphs).map(([name, iri]) => ({name, iri})),
    reserved: [...RESERVED_IDENTIFIERS],
  };
}

/** What one call answers or refuses. */
export interface PrefixCall {
  call: 'toFull' | 'toPrefixed' | 'isFullIri';
  value: string;
}

/** `untyped`: only a language without types can write the call, so a library may leave the case out. */
export type OntologyCaseDefinition = {id: string; title: string; note?: string; untyped?: true} & (
  | {names: string[]}
  | {register: {package: string; ontologies: unknown; withoutBase?: true}[]}
  | {prefixes: Record<string, unknown>; before?: PrefixMap; calls: PrefixCall[]}
);

export type OntologyCaseResult = {id: string; title: string; note?: string; [key: string]: unknown};

/** The rule of the generator: names that clash are refused. */
function named(localNames: string[]): object {
  const clashes = findOntologyNameCollisions(localNames);
  return clashes.length > 0 ? {clashes} : {named: localNames.map(ontologyIdentifier)};
}

function registered(calls: {package: string; ontologies: unknown; withoutBase?: true}[]): object {
  let error: (KeptError & {call: number}) | undefined;
  for (const [i, {package: name, ontologies, withoutBase}] of calls.entries()) {
    try {
      linkedPackage(name).registerOntologies(ontologies as OntologyDeclaration[], withoutBase ? undefined : import.meta.url);
    } catch (refusal) {
      error = {...keptError(refusal), call: i};
      break;
    }
  }
  const mine = ({packageName}: {packageName: string}) => calls.some((call) => call.package === packageName);
  return {
    registered: getRegisteredOntologies().filter(mine).map(({packageName, name, namespace, files, terms}) => ({
      package: packageName,
      name,
      namespace,
      data: files,
      terms: Object.fromEntries(Object.entries(terms).map(([key, term]) => [key, (term as {id: string}).id])),
    })),
    suggested: suggestedPrefixes().filter(mine).map(({packageName, ...rest}) => ({package: packageName, ...rest})),
    ...(error && {error}),
  };
}

function prefixed({prefixes, before, calls}: {prefixes: Record<string, unknown>; before?: PrefixMap; calls: PrefixCall[]}): object {
  const inUse = Prefix.toMap();
  try {
    Prefix.load(before ?? {});
    let error: KeptError | undefined;
    try {
      Prefix.load(prefixes as PrefixMap);
    } catch (refusal) {
      error = keptError(refusal);
    }
    return {
      loaded: Prefix.toMap(),
      ...(error && {error}),
      calls: calls.map(({call, value}) => {
        try {
          return {call, value, result: Prefix[call](value) ?? null};
        } catch (error) {
          if (!(error instanceof UnknownPrefixError)) throw error;
          return {call, value, unknownPrefix: {prefix: error.prefix, value: error.value}};
        }
      }),
    };
  } finally {
    Prefix.load(inUse);
  }
}

export async function runOntologyCase(id: string, definition: OntologyCaseDefinition): Promise<OntologyCaseResult> {
  const {id: _, title, note, ...input} = definition;
  const outcome = 'names' in input ? named(input.names) : 'register' in input ? registered(input.register) : prefixed(input);
  return {id, title, ...input, ...outcome, ...(note && {note})};
}
