/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

/**
 * Query extensions: a package adds functions, aggregates and value types to the query DSL.
 *
 * An extension has a name (`geo`). Its functions and aggregates are named `<extension>.<name>`
 * (`geo.distance`) in the IR and in DSL-JSON, and only the SPARQL layer knows their IRIs, so a
 * query names what it needs and never carries an IRI to call. The name is also a query feature
 * (`IDataset.supports`): a dataset is sent a query that uses the extension only when it declares
 * it, as it declares `transactions`.
 *
 * A value type gives a literal datatype a JavaScript value (a {@link TypedLiteral} subclass) and
 * an expression class, whose methods the properties of that datatype answer in a query.
 *
 * An extension package registers itself when it is imported:
 *
 * ```ts
 * registerQueryExtension({
 *   name: 'geo',
 *   functions: {distance: {iri: '…/function/geosparql/distance', trailing: [metre]}},
 *   aggregates: {aggUnion: {iri: '…/function/geosparql/aggUnion'}},
 *   datatypes: [{datatype: wktLiteral, parse: (lexical) => new Geo(lexical), expression: GeoExpression}],
 * });
 * declare module '@_linked/core/extensions/queryExtensions' {
 *   interface LinkedExtensions {geo: {value: Geo; methods: GeoMethods}}
 * }
 * ```
 */
import type {ExpressionNode, PropertyRefMap} from '../expressions/ExpressionNode.js';
import type {IRExpression} from '../queries/IntermediateRepresentation.js';
import {sharedState} from '../utils/sharedState.js';
import {TypedLiteral} from './TypedLiteral.js';

/**
 * The extensions the type checker knows, by name: the value type of their datatypes and the
 * methods a property of such a type has in a query. Empty here; an extension package adds its
 * entry with `declare module`.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface LinkedExtensions {}

/** The names of the extensions the type checker knows (query features, see `IDataset.supports`). */
export type ExtensionName = Extract<keyof LinkedExtensions, string>;

type ExtensionEntry = LinkedExtensions[keyof LinkedExtensions];
/** Every value type an extension gives a datatype. */
export type ExtensionValue = ExtensionEntry extends {value: infer V} ? V : never;
type MethodsOfEntry<T, E> = E extends {value: infer V; methods: infer M} ? (T extends V ? M : never) : never;
/** The query methods of an extension's value type `T`. */
export type ExtensionMethods<T> = MethodsOfEntry<T, ExtensionEntry>;

/** How SPARQL calls an extension function: its IRI, and IRIs passed after the query's own arguments. */
export type ExtensionFunction = {
  iri: string;
  /** Constant IRI arguments the store needs and the DSL fixes (a unit of measure). */
  trailing?: readonly string[];
};

/** The class of the expressions over a value type; its methods build the extension's calls. */
export type ExtensionExpressionClass = new (ir: IRExpression, refs?: PropertyRefMap) => ExpressionNode;

export type ExtensionDatatype = {
  /** The datatype IRI. */
  datatype: string;
  /** The value of a stored literal. A throw is a malformed literal: the read answers a plain `TypedLiteral`. */
  parse: (lexical: string, datatype: string) => TypedLiteral;
  expression: ExtensionExpressionClass;
  /** The methods of `expression` that aggregate: the ones a multi-valued path answers too. */
  aggregateMethods?: readonly string[];
};

export type QueryExtension = {
  /** Lower-case, a letter first: the prefix of its functions and the feature a dataset declares. */
  name: string;
  functions?: Readonly<Record<string, ExtensionFunction>>;
  aggregates?: Readonly<Record<string, {iri: string}>>;
  datatypes?: readonly ExtensionDatatype[];
};

type Registry = {
  extensions: Map<string, QueryExtension>;
  datatypes: Map<string, ExtensionDatatype>;
};

const registry = sharedState<Registry>('@_linked/core', 'queryExtensions', () => ({
  extensions: new Map(),
  datatypes: new Map(),
}));

/**
 * The features core itself names (`QueryFeature`). An extension called `min` would need no
 * declaration of its own: a dataset that lists core's `min` would be sent its functions.
 */
const CORE_FEATURES = new Set([
  'groupBy', 'min', 'max', 'shapelessDelete', 'triplesPattern', 'transactions', 'ask', 'triples', 'triplesTerms',
  'sharedNodes',
]);

const NAME = /^[a-z][A-Za-z0-9]*$/;
const MEMBER = /^[A-Za-z][A-Za-z0-9]*$/;
const ABSOLUTE_IRI = /^[a-zA-Z][a-zA-Z0-9+.-]*:[^\s<>"{}|\\^`]+$/;

/**
 * Add an extension. Registering the same name again replaces it (a second copy of the package, a
 * hot reload); a datatype another extension already took is refused.
 */
export function registerQueryExtension(extension: QueryExtension): void {
  const {name} = extension;
  if (!NAME.test(name)) {
    throw new Error(`Query extension name ${JSON.stringify(name)}: letters and digits, a lower-case letter first.`);
  }
  if (CORE_FEATURES.has(name)) throw new Error(`Query extension name '${name}' is a query feature of @_linked/core.`);
  const calls = [...Object.entries(extension.functions ?? {}), ...Object.entries(extension.aggregates ?? {})];
  const seen = new Set<string>();
  for (const [member, call] of calls) {
    if (!MEMBER.test(member)) throw new Error(`Query extension '${name}': ${JSON.stringify(member)} is not a function name.`);
    if (seen.has(member)) throw new Error(`Query extension '${name}': '${member}' is both a function and an aggregate.`);
    seen.add(member);
    for (const iri of [call.iri, ...((call as ExtensionFunction).trailing ?? [])]) {
      if (!ABSOLUTE_IRI.test(iri)) throw new Error(`Query extension '${name}.${member}': ${JSON.stringify(iri)} is not an absolute IRI.`);
    }
  }
  for (const {datatype} of extension.datatypes ?? []) {
    const owner = [...registry.extensions.values()].find(
      (other) => other.name !== name && other.datatypes?.some((d) => d.datatype === datatype),
    );
    if (owner) throw new Error(`Query extension '${name}': the datatype ${datatype} belongs to the extension '${owner.name}'.`);
  }
  for (const {datatype} of registry.extensions.get(name)?.datatypes ?? []) registry.datatypes.delete(datatype);
  registry.extensions.set(name, extension);
  for (const datatype of extension.datatypes ?? []) registry.datatypes.set(datatype.datatype, datatype);
}

/** The names of the registered extensions. */
export function queryExtensionNames(): string[] {
  return [...registry.extensions.keys()].sort();
}

export function isQueryExtension(name: string): boolean {
  return registry.extensions.has(name);
}

/** The extension a function or aggregate name belongs to (`geo.distance` → `geo`), or undefined for a built-in. */
export function extensionOfCall(name: string): string | undefined {
  const dot = name.indexOf('.');
  return dot < 0 ? undefined : name.slice(0, dot);
}

function memberOf<T>(name: string, members: (extension: QueryExtension) => Readonly<Record<string, T>> | undefined): T | undefined {
  const prefix = extensionOfCall(name);
  const extension = prefix === undefined ? undefined : registry.extensions.get(prefix);
  const all = extension && members(extension);
  const member = name.slice((prefix?.length ?? 0) + 1);
  return all && Object.prototype.hasOwnProperty.call(all, member) ? all[member] : undefined;
}

export const extensionFunction = (name: string): ExtensionFunction | undefined => memberOf(name, (e) => e.functions);
export const extensionAggregate = (name: string): {iri: string} | undefined => memberOf(name, (e) => e.aggregates);

/**
 * Refuse a dotted name no registered extension defines. The packages are what bring the functions
 * in, so the usual cause is that the process did not import one.
 */
export function assertExtensionCall(name: string): void {
  const extension = extensionOfCall(name);
  if (extension === undefined || extensionFunction(name) || extensionAggregate(name)) return;
  throw new Error(
    registry.extensions.has(extension)
      ? `The query extension '${extension}' has no function '${name}'.`
      : `The query uses '${name}', of the query extension '${extension}', which is not loaded: ` +
        `import the package that provides it (for geo: \`import '@_linked/geo'\`).`,
  );
}

/** The value type registered for a datatype IRI. */
export function extensionDatatype(datatype: string | undefined): ExtensionDatatype | undefined {
  return datatype === undefined ? undefined : registry.datatypes.get(datatype);
}

/**
 * The value of a literal: its extension's, else a plain {@link TypedLiteral}. Also for a literal
 * the extension cannot parse, so one malformed value in a store does not fail the whole read.
 */
export function typedLiteralValue(lexical: string, datatype: string): TypedLiteral {
  const type = extensionDatatype(datatype);
  if (type) {
    try {
      return type.parse(lexical, datatype);
    } catch {
      return new TypedLiteral(lexical, datatype);
    }
  }
  return new TypedLiteral(lexical, datatype);
}
