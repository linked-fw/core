import type {
  IRCreateMutation,
  IRExpression,
  IRGraphPattern,
  IRFieldValue,
  IRNodeData,
  IRSetModificationValue,
  IRCountQuery,
  IRSelectQuery,
  IRUpdateMutation,
  IRUpsertMutation,
  CreateResult,
  ResultFieldValue,
  ResultRow,
  SelectResult,
  UpdateResult,
} from '../queries/IntermediateRepresentation.js';

// ---------------------------------------------------------------------------
// SPARQL JSON Result Types
// ---------------------------------------------------------------------------

export type SparqlJsonResults = {
  head: {vars: string[]};
  results: {
    bindings: SparqlBinding[];
  };
};

/**
 * The `application/sparql-results+json` form of an **ASK** response:
 * `{"head": {}, "boolean": true}`. It carries no `results` key at all, which is
 * why this is a sibling type rather than an optional field on
 * {@link SparqlJsonResults} — that type would then describe a shape no endpoint
 * returns.
 */
export type SparqlAskResults = {
  head: {vars?: string[]; link?: string[]};
  boolean: boolean;
};

/** Either form a SPARQL query endpoint can return for the queries this layer emits. */
export type SparqlQueryResults = SparqlJsonResults | SparqlAskResults;

/** Narrowing guard for {@link SparqlQueryResults} — true for a SELECT result set. */
export function isSparqlSelectResults(
  json: SparqlQueryResults,
): json is SparqlJsonResults {
  return (json as SparqlJsonResults)?.results?.bindings !== undefined;
}

export type SparqlBinding = Record<
  string,
  {
    type: 'uri' | 'literal' | 'bnode' | 'typed-literal';
    value: string;
    datatype?: string;
    'xml:lang'?: string;
  }
>;

import {xsd, ns as xsdNs} from '../ontologies/xsd.js';
import {listCellVars, sanitizeVarName} from './sparqlUtils.js';
import {projectedNames, type VariableNames} from './variableNames.js';
import {projectedEntityAliases} from '../queries/IRProjection.js';
import {rdf, ns as rdfNs} from '../ontologies/rdf.js';
import {propertyLabelOf} from '../shapes/nodeShapeData.js';
import {isLiteralObject} from '../extensions/TypedLiteral.js';
import {catalogOf, getActiveShapeCatalog, withShapeCatalog} from '../utils/ShapeClass.js';
import {extensionDatatype, typedLiteralValue} from '../extensions/queryExtensions.js';

// ---------------------------------------------------------------------------
// XSD constants (derived from ontology module)
// ---------------------------------------------------------------------------

const XSD_BOOLEAN = xsd.boolean.id;
const XSD_INTEGER = xsd.integer.id;
const XSD_LONG = xsd.long.id;
const XSD_DECIMAL = xsd.decimal.id;
const XSD_FLOAT = xsd.float.id;
const XSD_DOUBLE = xsd.double.id;
const XSD_DATE_TIME = xsd.dateTime.id;
const XSD_DATE = xsd.date.id;

const XSD_NS = xsdNs('').id;
const RDF_NS = rdfNs('').id;

/** A datatype of XSD or RDF itself (`xsd:time`, `rdf:langString`), read as its text when it has no value above. */
const isTextDatatype = (datatype: string): boolean => datatype.startsWith(XSD_NS) || datatype.startsWith(RDF_NS);

const NUMERIC_DATATYPES = new Set([
  XSD_INTEGER,
  XSD_LONG,
  XSD_DECIMAL,
  XSD_FLOAT,
  XSD_DOUBLE,
]);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------


const traverseKey = (alias: string, property: string): string => `${alias}::${property}`;

/**
 * Every traverse of the query, at any depth, as (from, property) → target alias: the bindings
 * `irToAlgebra`'s variable registry makes for them (a later traverse of the same pair wins, and
 * a filtered one is left out, as it is there).
 */
function collectTraverseVars(patterns: readonly IRGraphPattern[], out = new Map<string, string>()): Map<string, string> {
  for (const pattern of patterns) {
    switch (pattern.kind) {
      case 'traverse':
        if (!pattern.filter) out.set(traverseKey(pattern.from, pattern.property), pattern.to);
        break;
      case 'join':
        collectTraverseVars(pattern.patterns, out);
        break;
      case 'union':
        collectTraverseVars(pattern.branches, out);
        break;
      case 'optional':
      case 'exists':
        collectTraverseVars([pattern.pattern], out);
        break;
    }
  }
  return out;
}

/**
 * Derives the SPARQL variable name that will appear in the result bindings
 * for a given projection expression.
 *
 * Convention (aligned with irToAlgebra variable naming):
 * - `property_expr(sourceAlias, property)` → its name in {@link VariableNames}, `{sourceAlias}_{label}` when that is free
 * - `alias_expr(alias)` → `{alias}`
 * - `aggregate_expr` → uses the projection alias directly
 * - Anything else → falls back to the projection alias
 */
function sparqlVarName(
  expression: IRExpression,
  projectionAlias: string,
  traverseVars: ReadonlyMap<string, string>,
  names: VariableNames,
): string {
  switch (expression.kind) {
    case 'property_expr': {
      // A relation the query also traverses (`[u.ofKey]` with `.where(u => u.ofKey.key…)`)
      // is read from the traversal's variable: `irToAlgebra` binds (alias, property) to the
      // traverse target and projects that variable, not `{alias}_{local name}`.
      const traversed = traverseVars.get(traverseKey(expression.sourceAlias, expression.property));
      if (traversed) return traversed;
      return names.of(expression.sourceAlias, expression.property);
    }
    case 'alias_expr':
      return expression.alias;
    case 'aggregate_expr':
      return projectionAlias;
    default:
      return projectionAlias;
  }
}

/**
 * Coerces a raw SPARQL binding value into the appropriate JS type
 * based on the binding's type and datatype annotations.
 */
function coerceValue(
  binding: {type: string; value: string; datatype?: string},
): ResultFieldValue {
  // URI → return the URI string as an id
  if (binding.type === 'uri') {
    return binding.value;
  }

  // Typed literal → coerce based on datatype
  if (binding.datatype) {
    if (binding.datatype === XSD_BOOLEAN) {
      return binding.value === 'true' || binding.value === '1';
    }
    if (NUMERIC_DATATYPES.has(binding.datatype)) {
      return Number(binding.value);
    }
    if (binding.datatype === XSD_DATE_TIME || binding.datatype === XSD_DATE) {
      return new Date(binding.value);
    }
    if (extensionDatatype(binding.datatype) || !isTextDatatype(binding.datatype)) {
      return typedLiteralValue(binding.value, binding.datatype);
    }
  }

  // Untyped literal or bnode → string
  return binding.value;
}

// ---------------------------------------------------------------------------
// Type: nesting descriptor for reconstructing nested objects from flat bindings
// ---------------------------------------------------------------------------

type FieldDescriptor = {
  key: string;
  sparqlVar: string;
  expression: IRExpression;
  /** Maximum cardinality from PropertyShapeData. Absent → multi-value (collected into array). */
  maxCount?: number;
};

type NestedGroup = {
  key: string;
  traverseAlias: string;
  flatFields: FieldDescriptor[];
  nestedGroups: NestedGroup[];
  maxCount?: number;
};

type NestingDescriptor = {
  /** The root alias variable name (e.g. "a0") */
  rootVar: string;
  /** Flat fields: fields directly on the root entity */
  flatFields: FieldDescriptor[];
  /** Nested groups: fields that come from traversed entities (recursive) */
  nestedGroups: NestedGroup[];
};

type TraverseStep = {from: string; property: string; maxCount?: number; resultKey?: string};
type ChainLink = {alias: string; property: string; maxCount?: number; resultKey?: string};

/**
 * Builds the alias chain from sourceAlias back to rootAlias by walking the traverseMap.
 * Returns the chain from root outward, e.g. [{alias: "a1", property: "friends"}, {alias: "a2", property: "bestFriend"}].
 */
function buildAliasChain(
  sourceAlias: string,
  rootAlias: string,
  traverseMap: Map<string, TraverseStep>,
): Array<ChainLink> {
  const chain: Array<ChainLink> = [];
  let current = sourceAlias;
  while (current !== rootAlias) {
    const info = traverseMap.get(current);
    if (!info) break;
    chain.unshift({alias: current, property: info.property, maxCount: info.maxCount, resultKey: info.resultKey});
    current = info.from;
  }
  return chain;
}

/**
 * Inserts a field into the nesting tree at the position described by the alias chain.
 * Creates intermediate NestedGroup nodes as needed.
 */
function insertIntoTree(
  root: {flatFields: FieldDescriptor[]; nestedGroups: NestedGroup[]},
  chain: Array<ChainLink>,
  field: FieldDescriptor,
): void {
  if (chain.length === 0) {
    // Skip alias_expr fields that match the group's traverseAlias — the entity's
    // id is already captured by collectNestedGroup via binding[traverseAlias].
    if (
      field.expression.kind === 'alias_expr' &&
      'traverseAlias' in root &&
      field.expression.alias === (root as NestedGroup).traverseAlias
    ) {
      return;
    }
    root.flatFields.push(field);
    return;
  }

  const target = chain[0];
  let group = root.nestedGroups.find((g) => g.traverseAlias === target.alias);
  if (!group) {
    group = {
      key: target.resultKey ?? propertyLabelOf(target.property),
      traverseAlias: target.alias,
      flatFields: [],
      nestedGroups: [],
      maxCount: target.maxCount,
    };
    root.nestedGroups.push(group);
  }

  // Recurse: remaining chain determines where the field sits within this group
  insertIntoTree(group, chain.slice(1), field);
}

/**
 * Analyzes the query structure to build a recursive nesting descriptor that guides
 * how flat SPARQL bindings should be grouped into nested result objects.
 */
function buildNestingDescriptor(query: IRSelectQuery): NestingDescriptor {
  const rootAlias = query.root.alias;

  // Build a map from alias → traverse pattern (to identify which aliases are traversals)
  const traverseMap = new Map<string, TraverseStep>();
  for (const pattern of query.patterns) {
    if (pattern.kind === 'traverse') {
      traverseMap.set(pattern.to, {
        from: pattern.from,
        property: pattern.property,
        maxCount: pattern.maxCount,
        resultKey: pattern.resultKey,
      });
    }
  }

  const traverseVars = collectTraverseVars(query.patterns);
  const names = projectedNames(query.projection);

  const descriptor: NestingDescriptor = {
    rootVar: rootAlias,
    flatFields: [],
    nestedGroups: [],
  };

  const resultMap = query.resultMap ?? [];
  const fieldAliases = projectedEntityAliases(query.projection, traverseMap);
  const projectionByAlias = new Map(
    query.projection.map((p) => [p.alias, p]),
  );

  for (const entry of resultMap) {
    const projItem = projectionByAlias.get(entry.alias);

    // A result map without its projection: read as an aggregate (single-value, root-level).
    if (!projItem) {
      const resultKey = propertyLabelOf(entry.key);
      const field: FieldDescriptor = {
        key: resultKey,
        sparqlVar: entry.alias,
        expression: {kind: 'aggregate_expr', name: 'count', args: []} as any,
        maxCount: 1,
      };
      descriptor.flatFields.push(field);
      continue;
    }

    const expression = projItem.expression;
    const sparqlVar = sparqlVarName(expression, entry.alias, traverseVars, names);
    const resultKey = propertyLabelOf(entry.key);

    // Determine which entity this field belongs to
    let sourceAlias: string;
    if (projItem.scope && expression.kind !== 'aggregate_expr') {
      // A value of a nested select is its member's, whatever it reads (an outer path, a computed value).
      sourceAlias = projItem.scope;
    } else if (expression.kind === 'property_expr') {
      sourceAlias = expression.sourceAlias;
    } else if (expression.kind === 'alias_expr') {
      sourceAlias = expression.alias;
    } else if (expression.kind === 'aggregate_expr') {
      // Grouped per the entity it reads when the result holds that entity (a sub-select's
      // `f.friends.size()`), else per the one it was selected on. A filtered count reads the
      // counted traversal's own alias, which hangs from the entity.
      const arg = expression.args.find((a) => a.kind === 'property_expr' || a.kind === 'alias_expr');
      const read =
        arg?.kind === 'property_expr' ? arg.sourceAlias
        : arg?.kind === 'alias_expr' ? traverseMap.get(arg.alias)?.from
        : undefined;
      sourceAlias = read !== undefined && fieldAliases.has(read) ? read : projItem.scope ?? rootAlias;
    } else {
      sourceAlias = projItem.scope ?? rootAlias;
    }

    const field: FieldDescriptor = {key: resultKey, sparqlVar, expression};
    if (expression.kind === 'property_expr') {
      // property_expr carries maxCount from PropertyShapeData — absent means multi-value
      if (typeof expression.maxCount === 'number') {
        field.maxCount = expression.maxCount;
      }
    } else {
      // All other expressions (aggregate_expr, binary_expr, function_expr, etc.)
      // produce a single scalar value per entity/group — always single-value
      field.maxCount = 1;
    }

    if (sourceAlias === rootAlias) {
      descriptor.flatFields.push(field);
    } else {
      // Build the full chain from root to sourceAlias and insert into tree
      const chain = buildAliasChain(sourceAlias, rootAlias, traverseMap);
      insertIntoTree(descriptor, chain, field);
    }
  }

  refuseDuplicateKeys(descriptor);
  return descriptor;
}

/** Refuses two fields one entity's row would hold under the same key, at every depth: one would overwrite the other. The same value twice is one. */
function refuseDuplicateKeys(
  {flatFields, nestedGroups}: {flatFields: FieldDescriptor[]; nestedGroups: NestedGroup[]},
  path = '',
): void {
  flatFields.forEach(({key, sparqlVar}, i) => {
    if (flatFields.some((other, j) => j < i && other.key === key && other.sparqlVar !== sparqlVar)) {
      throw new Error(
        `Duplicate result key "${path}${key}" in projection. ` +
        (key === 'expr'
          ? 'Computed fields share the name "expr": give each a name of its own, such as {long: p.name.strlen()}.'
          : `Two properties with the same local name are two values under one key. Name the fields: {a: p.${path}${key}, b: p.${path}as(Sub).${key}}.`),
      );
    }
  });
  nestedGroups.forEach((group, i) => {
    if (nestedGroups.some((other, j) => j < i && other.key === group.key)) {
      throw new Error(
        `Duplicate result key "${path}${group.key}" in projection. Fields through one relation are ` +
        `answered under its own name, so a select cannot hold two different filters of it, or a filtered ` +
        `and an unfiltered one. Select them in two queries.`,
      );
    }
    // The relation itself beside fields through it (`[p.friends, p.friends.name]`) reads the same members.
    if (flatFields.some((field) => field.key === group.key && field.sparqlVar !== group.traverseAlias)) {
      throw new Error(
        `Duplicate result key "${path}${group.key}" in projection. Fields through a relation are answered under ` +
        `its own name: give the other field a name of its own, such as {count: p.${path}${group.key}.size()}.`,
      );
    }
    refuseDuplicateKeys(group, `${path}${group.key}.`);
  });
}

// ---------------------------------------------------------------------------
// Main API: mapSparqlSelectResult
// ---------------------------------------------------------------------------

/**
 * Maps a SPARQL JSON result set back into the `SelectResult` shape expected
 * by the Linked DSL.
 *
 * 1. Walks `query.resultMap` to know which alias → result key mapping
 * 2. Walks `query.projection` to know each alias's expression type (for type coercion)
 * 3. For each binding row, extracts values by variable name, coerces types, handles missing → null
 * 4. Groups rows by root alias to reconstruct nested objects
 * 5. If `query.singleResult` → returns single row or null
 */
export function mapSparqlSelectResult(
  json: SparqlJsonResults,
  query: IRSelectQuery,
): SelectResult {
  // Labels are read from the shapes of the query's catalog, also after the wait for the store.
  const catalog = catalogOf(query);
  if (catalog !== undefined && catalog !== getActiveShapeCatalog()) {
    return withShapeCatalog(catalog, () => mapSparqlSelectResult(json, query));
  }
  const bindings = json.results.bindings;

  // A grouped select: one row per group, its keys and aggregates, no id.
  if (query.groupBy && query.groupBy.length > 0) {
    return mapGroupedRows(bindings, query);
  }

  // If no resultMap, just return entity references
  if (!query.resultMap || query.resultMap.length === 0) {
    const rootVar = query.root.alias;
    const rows: ResultRow[] = [];
    const seenIds = new Set<string>();
    for (const binding of bindings) {
      const rootBinding = binding[rootVar];
      if (!rootBinding) continue;
      const id = rootBinding.value;
      if (seenIds.has(id)) continue;
      seenIds.add(id);
      rows.push({id});
    }
    if (query.singleResult) {
      return rows.length > 0 ? rows[0] : null;
    }
    return rows;
  }

  const descriptor = buildNestingDescriptor(query);

  // If there are no nested groups, produce flat rows
  if (descriptor.nestedGroups.length === 0) {
    return mapFlatRows(bindings, descriptor, query);
  }

  // Otherwise, group and nest
  return mapNestedRows(bindings, descriptor, query);
}

/**
 * The rows of a grouped select: one per binding, each the select's fields by result key. A key
 * that is a node is `{id}`; an unbound key (the group of members without that value) is `null`.
 * Read through the result map, whose aliases `irToAlgebra` renames on collisions.
 */
function mapGroupedRows(bindings: SparqlBinding[], query: IRSelectQuery): ResultRow[] {
  const traverseVars = collectTraverseVars(query.patterns);
  const names = projectedNames(query.projection);
  const projectionByAlias = new Map(query.projection.map((p) => [p.alias, p]));
  const fields = (query.resultMap ?? []).map((entry) => {
    const item = projectionByAlias.get(entry.alias);
    // No projection item under the alias: an aggregate or expression renamed to avoid a
    // traversal variable, read under its new name.
    const sparqlVar = item ? sparqlVarName(item.expression, entry.alias, traverseVars, names) : entry.alias;
    return {key: propertyLabelOf(entry.key), sparqlVar};
  });
  return bindings.map((binding) => {
    const row: Record<string, ResultFieldValue> = {};
    for (const field of fields) {
      const val = binding[field.sparqlVar];
      row[field.key] = !val ? null : val.type === 'uri' ? ({id: val.value} as ResultRow) : coerceValue(val);
    }
    return row as ResultRow;
  });
}

/**
 * Checks whether a flat field is multi-value (no maxCount or maxCount > 1).
 */
function isMultiValueField(field: FieldDescriptor): boolean {
  return typeof field.maxCount !== 'number' || field.maxCount > 1;
}

/** Whether a field reads a list property (`list: true`), as its members in order. */
function isListField(field: FieldDescriptor): boolean {
  return field.expression.kind === 'property_expr' && !!field.expression.list;
}

/** A list member: an IRI as `{id}`, a literal coerced as any other value. */
function memberValue(term: SparqlBinding[string]): ResultFieldValue {
  return term.type === 'uri' ? ({id: term.value} as ResultRow) : coerceValue(term);
}

/**
 * The members of a list field, in list order, from the cells its bindings read
 * (`listCellVars`): the walk starts at the list node and follows each cell's `rdf:rest` to
 * `rdf:nil`. Blank-node cells are walked by their labels, which are stable within one result.
 * A cell without `rdf:first` is skipped, and a cycle or a cell that was not read ends the walk,
 * each with a warning. Without a list the field is an empty array.
 */
function listMembers(field: FieldDescriptor, bindings: SparqlBinding[]): ResultFieldValue[] {
  const vars = listCellVars(field.sparqlVar);
  let head: string | undefined;
  const cells = new Map<string, {first?: SparqlBinding[string]; rest?: string}>();
  for (const binding of bindings) {
    const headTerm = binding[field.sparqlVar];
    if (!headTerm) continue;
    // One list per subject: another list node (a second copy of the subject) is not mixed in.
    if (head === undefined) head = headTerm.value;
    else if (headTerm.value !== head) continue;
    const cell = binding[vars.cell];
    if (!cell) continue;
    const entry = cells.get(cell.value) ?? {};
    if (binding[vars.first] && !entry.first) entry.first = binding[vars.first];
    if (binding[vars.rest] && !entry.rest) entry.rest = binding[vars.rest].value;
    cells.set(cell.value, entry);
  }
  const members: ResultFieldValue[] = [];
  const visited = new Set<string>();
  for (let cursor = head; cursor !== undefined && cursor !== rdf.nil.id; ) {
    const cell = cells.get(cursor);
    if (!cell || visited.has(cursor)) {
      console.warn(
        `[linked] The list of "${field.key}" ${cell ? 'is cyclic' : `has a cell that could not be read (${cursor})`}: ` +
          'it is read up to there.',
      );
      break;
    }
    visited.add(cursor);
    if (cell.first) members.push(memberValue(cell.first));
    else console.warn(`[linked] A cell of the list of "${field.key}" has no rdf:first (${cursor}): it is skipped.`);
    cursor = cell.rest;
  }
  return members;
}

/**
 * Extracts a single field value from a SPARQL binding.
 * URI bindings are wrapped as entity references ({id: ...}), regardless of
 * whether the expression is an alias_expr or property_expr — any URI-typed
 * SPARQL value represents an entity reference in the result.
 */
function extractFieldValue(
  field: FieldDescriptor,
  binding: SparqlBinding,
): ResultFieldValue {
  const val = binding[field.sparqlVar];
  if (!val) return null;
  if (val.type === 'uri') {
    return {id: val.value} as ResultRow;
  }
  return coerceValue(val);
}

/**
 * Collects multi-value flat fields from all bindings for a given root entity,
 * producing deduplicated arrays for multi-value fields and single values
 * for single-value fields.
 */
function populateFlatFields(
  row: ResultRow,
  fields: FieldDescriptor[],
  groupBindings: SparqlBinding[],
): void {
  const listFields = fields.filter(isListField);
  const multiValueFields = fields.filter((f) => !isListField(f) && isMultiValueField(f));
  const singleValueFields = fields.filter((f) => !isListField(f) && !isMultiValueField(f));

  // List fields: the members, in list order
  for (const field of listFields) {
    row[field.key] = listMembers(field, groupBindings) as ResultFieldValue;
  }

  // Single-value fields: take first binding
  for (const field of singleValueFields) {
    row[field.key] = extractFieldValue(field, groupBindings[0]);
  }

  // Multi-value fields (no maxCount): collect all distinct values across bindings.
  // URI bindings produce ResultRow[] (entity references like friends),
  // literal bindings produce string[]/number[]/etc (like nickNames).
  for (const field of multiValueFields) {
    const seenValues = new Set<string>();
    const values: ResultFieldValue[] = [];
    for (const binding of groupBindings) {
      const val = binding[field.sparqlVar];
      if (!val) continue;
      if (seenValues.has(val.value)) continue;
      seenValues.add(val.value);
      const extracted = extractFieldValue(field, binding);
      if (extracted !== null) {
        values.push(extracted);
      }
    }
    row[field.key] = values as ResultFieldValue;
  }
}

/**
 * Maps flat (non-nested) result rows — no traversals involved.
 * Groups bindings by root ID to collect multi-value flat fields into arrays.
 */
function mapFlatRows(
  bindings: SparqlBinding[],
  descriptor: NestingDescriptor,
  query: IRSelectQuery,
): SelectResult {
  // Group bindings by root entity id
  const rootGroups = new Map<string, SparqlBinding[]>();

  for (const binding of bindings) {
    const rootBinding = binding[descriptor.rootVar];
    if (!rootBinding) continue;
    const id = rootBinding.value;

    let group = rootGroups.get(id);
    if (!group) {
      group = [];
      rootGroups.set(id, group);
    }
    group.push(binding);
  }

  const rows: ResultRow[] = [];

  for (const [rootId, groupBindings] of rootGroups) {
    const row: ResultRow = {id: rootId};
    populateFlatFields(row, descriptor.flatFields, groupBindings);
    rows.push(row);
  }

  if (query.singleResult) {
    return rows.length > 0 ? rows[0] : null;
  }
  return rows;
}

/**
 * Scans bindings to identify which nested groups represent literal property
 * traversals (e.g. `p.hobby.where(h => h.equals('Jogging'))`) vs entity
 * traversals. Returns a set of traverse aliases that resolve to literals.
 *
 * Scans ALL non-null bindings for each group to validate type consistency.
 * If mixed types are found (both URI and literal), defaults to literal
 * treatment — coerceValue handles both safely.
 */
function detectLiteralTraversals(
  groups: NestedGroup[],
  bindings: SparqlBinding[],
): Set<string> {
  const literalAliases = new Set<string>();
  for (const group of groups) {
    let seenUri = false;
    let seenLiteral = false;
    for (const binding of bindings) {
      const val = binding[group.traverseAlias];
      if (!val) continue;
      if (val.type === 'uri') seenUri = true;
      else seenLiteral = true;
    }
    // Literal-only or mixed types → treat as literal (safe fallback)
    if (seenLiteral) {
      literalAliases.add(group.traverseAlias);
    }
  }
  return literalAliases;
}

/**
 * Collects the coerced literal value from a nested group that traverses a
 * datatype property. Returns the first non-null value, or null if absent.
 */
function collectLiteralTraversalValue(
  nestedGroup: NestedGroup,
  bindings: SparqlBinding[],
): ResultFieldValue {
  for (const binding of bindings) {
    const val = binding[nestedGroup.traverseAlias];
    if (!val) continue;
    return coerceValue(val);
  }
  return null;
}

/**
 * Assigns the collected value of a nested group to a result row,
 * unwrapping single-value properties (maxCount <= 1) from arrays to
 * a single ResultRow or null.
 */
function assignNestedGroupValue(
  row: ResultRow,
  nestedGroup: NestedGroup,
  bindings: SparqlBinding[],
  literalAliases: Set<string>,
): void {
  if (literalAliases.has(nestedGroup.traverseAlias)) {
    row[nestedGroup.key] = collectLiteralTraversalValue(nestedGroup, bindings);
  } else {
    const collected = collectNestedGroup(nestedGroup, bindings);
    if (typeof nestedGroup.maxCount === 'number' && nestedGroup.maxCount <= 1) {
      row[nestedGroup.key] = collected.length > 0 ? collected[0] : null;
    } else {
      row[nestedGroup.key] = collected;
    }
  }
}

/**
 * Recursively collects entities for a nested group from a set of bindings.
 * Groups bindings by the nested entity's ID, populates fields, and recurses
 * into any deeper nested groups.
 */
function collectNestedGroup(
  nestedGroup: NestedGroup,
  bindings: SparqlBinding[],
): ResultRow[] {
  const entityMap = new Map<string, {row: ResultRow; bindings: SparqlBinding[]}>();

  for (const binding of bindings) {
    const idBinding = binding[nestedGroup.traverseAlias];
    if (!idBinding) continue;
    const entityId = idBinding.value;

    let entry = entityMap.get(entityId);
    if (!entry) {
      entry = {row: {id: entityId}, bindings: []};
      entityMap.set(entityId, entry);
    }
    entry.bindings.push(binding);
  }

  // Fields from all of the entity's bindings: a multi-valued field collects its values across
  // them, as on the root entity.
  for (const entry of entityMap.values()) {
    populateFlatFields(entry.row, nestedGroup.flatFields, entry.bindings);
  }

  // Recurse into deeper nested groups
  const allNestedBindings = Array.from(entityMap.values()).flatMap((e) => e.bindings);
  const deepLiteralAliases = detectLiteralTraversals(nestedGroup.nestedGroups, allNestedBindings);
  for (const [, entry] of entityMap) {
    for (const deeperGroup of nestedGroup.nestedGroups) {
      assignNestedGroupValue(entry.row, deeperGroup, entry.bindings, deepLiteralAliases);
    }
  }

  return Array.from(entityMap.values()).map((e) => e.row);
}

/**
 * Maps nested result rows — groups flat SPARQL bindings by root entity,
 * then recursively collects traversed entities into nested arrays.
 */
function mapNestedRows(
  bindings: SparqlBinding[],
  descriptor: NestingDescriptor,
  query: IRSelectQuery,
): SelectResult {
  // Group bindings by root entity id
  const rootGroups = new Map<string, SparqlBinding[]>();

  for (const binding of bindings) {
    const rootBindingVal = binding[descriptor.rootVar];
    if (!rootBindingVal) continue;
    const rootId = rootBindingVal.value;

    let group = rootGroups.get(rootId);
    if (!group) {
      group = [];
      rootGroups.set(rootId, group);
    }
    group.push(binding);
  }

  // Pre-scan ALL bindings to determine which nested groups are literal traversals.
  // This must span all root groups because a specific root entity may have no
  // binding for the alias (OPTIONAL miss) — we need at least one bound value
  // to know the type.
  const literalAliases = detectLiteralTraversals(descriptor.nestedGroups, bindings);

  const rows: ResultRow[] = [];

  for (const [rootId, groupBindings] of rootGroups) {
    const row: ResultRow = {id: rootId};

    // Flat fields — single-value from first binding, multi-value collected across all
    populateFlatFields(row, descriptor.flatFields, groupBindings);

    // Nested groups — recursively collect traversed entities (or literal values)
    for (const nestedGroup of descriptor.nestedGroups) {
      assignNestedGroupValue(row, nestedGroup, groupBindings, literalAliases);
    }

    rows.push(row);
  }

  if (query.singleResult) {
    return rows.length > 0 ? rows[0] : null;
  }
  return rows;
}

// ---------------------------------------------------------------------------
// mapSparqlCreateResult
// ---------------------------------------------------------------------------

/**
 * Constructs a `CreateResult` from a generated URI and the IR create mutation.
 * Echoes back the created fields as a `ResultRow` with the generated URI as `id`.
 */
export function mapSparqlCreateResult(
  generatedUri: string,
  query: IRCreateMutation,
): CreateResult {
  const row: ResultRow = {id: generatedUri};
  populateRowFromNodeData(row, query.data);
  return row;
}

/**
 * Recursively populates a ResultRow from IRNodeData.
 */
function populateRowFromNodeData(row: ResultRow, data: IRNodeData): void {
  for (const field of data.fields) {
    const key = propertyLabelOf(field.property);
    row[key] = fieldValueToResult(field.value);
  }
}

/**
 * Converts an IRFieldValue to the corresponding ResultFieldValue.
 */
function fieldValueToResult(value: IRFieldValue): ResultFieldValue {
  if (value === null || value === undefined) return null;

  if (typeof value === 'string') return value;
  if (typeof value === 'number') return value;
  if (typeof value === 'boolean') return value;
  if (isLiteralObject(value)) return value;

  // NodeReferenceValue — has an id field
  if (typeof value === 'object' && 'id' in value && !('shape' in value) && !('fields' in value)) {
    return {id: (value as {id: string}).id} as ResultRow;
  }

  // IRNodeData — nested created entity
  if (typeof value === 'object' && 'shape' in value && 'fields' in value) {
    const nested = value as IRNodeData;
    const nestedRow: ResultRow = {id: nested.id || ''};
    populateRowFromNodeData(nestedRow, nested);
    return nestedRow;
  }

  // Array
  if (Array.isArray(value)) {
    return value.map((item) => {
      const result = fieldValueToResult(item);
      if (result && typeof result === 'object' && 'id' in result) {
        return result as ResultRow;
      }
      return result as ResultRow;
    }) as ResultRow[];
  }

  return null;
}

const isSetModification = (value: IRFieldValue): value is IRSetModificationValue =>
  typeof value === 'object' && value !== null && ('add' in value || 'remove' in value);

const resultRows = (values: IRFieldValue[] = []): ResultRow[] => fieldValueToResult(values) as ResultRow[];

// ---------------------------------------------------------------------------
// mapSparqlUpdateResult
// ---------------------------------------------------------------------------

/**
 * Maps a SPARQL `ASK` response to the boolean it carries.
 *
 * Throws on a SELECT result set rather than coercing one. A result set is not a
 * failed `ASK` — it means the wrong query form reached the endpoint, and the
 * existence check that called this exists precisely so that "could not ask" is
 * never quietly reported as `false`.
 */
export function mapSparqlAskResult(json: SparqlQueryResults): boolean {
  const value = (json as SparqlAskResults)?.boolean;
  if (typeof value !== 'boolean') {
    throw new Error(
      'Expected a SPARQL ASK response with a `boolean` field, got ' +
      (isSparqlSelectResults(json)
        ? 'a SELECT result set'
        : `${JSON.stringify(json)?.slice(0, 200)}`) +
      '. The endpoint did not answer the ASK query that was sent.',
    );
  }
  return value;
}

/**
 * Reads the number out of a root-count result set.
 *
 * Strict on purpose, and in exactly the way {@link mapSparqlAskResult} is strict: a
 * missing binding, an empty result set or a non-numeric value **throws**. It never
 * defaults to `0`, because `0` is a perfectly plausible count — it renders an empty
 * table and is indistinguishable from real data, so a broken count that returned it
 * would hide instead of failing.
 *
 * A well-formed `COUNT` over an empty match set does bind `?count` to `0`, and that
 * is returned as the real answer it is.
 */
export function mapSparqlCountResult(
  json: SparqlQueryResults,
  query: IRCountQuery,
): number {
  if (!isSparqlSelectResults(json)) {
    throw new Error(
      'Expected a SPARQL SELECT result set for a count query, got ' +
      `${JSON.stringify(json)?.slice(0, 200)}. The endpoint did not answer the ` +
      'SELECT (COUNT(…)) query that was sent.',
    );
  }
  const variable = sanitizeVarName(query.alias);
  const binding = json.results.bindings[0]?.[variable];
  if (!binding) {
    throw new Error(
      `A count result set has no binding for ?${variable}. A root COUNT is an ` +
      'aggregate over the whole match set, so it always yields exactly one row — an ' +
      'empty result set means the query that ran was not the count that was built.',
    );
  }
  // `Number('')` and `Number('  ')` are both 0, and `Number.isFinite(0)` is true —
  // so a blank lexical form must be rejected BEFORE the numeric check, or the one
  // value this function exists not to invent is exactly the one it would return.
  const lexical = binding.value?.trim();
  const value = lexical ? Number(lexical) : NaN;
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(
      `A count result bound ?${variable} to ${JSON.stringify(binding.value)}, which ` +
      'is not a non-negative integer. It is not coerced — a count that silently reads ' +
      'as 0 hides a broken query behind an empty table. (These checks are repeated ' +
      'here rather than left to `resolveRead`, because a caller may hold a store and ' +
      'pass a count query to `readQuery` on it directly, which does not go through ' +
      'that helper.)',
    );
  }
  return value;
}

/**
 * Constructs an `UpdateResult` from the IR update mutation.
 * Echoes back the updated fields as an `UpdateResult` with the target node's `id`.
 */
export function mapSparqlUpdateResult(
  // Upsert returns exactly what update returns — the caller deliberately does not learn
  // whether the node was created or replaced (that would cost the extra read the single
  // round-trip exists to avoid). Only `id` and `data.fields` are read, which both carry.
  query: IRUpdateMutation | IRUpsertMutation,
): UpdateResult {
  const result: UpdateResult = {id: query.id};

  for (const field of query.data.fields) {
    const key = propertyLabelOf(field.property);
    result[key] = isSetModification(field.value)
      ? {added: resultRows(field.value.add), removed: resultRows(field.value.remove)}
      : fieldValueToResult(field.value);
  }

  return result;
}
