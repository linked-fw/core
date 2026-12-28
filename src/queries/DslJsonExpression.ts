/**
 * DSL-JSON expression codec — the bidirectional bridge between the runtime
 * expression IR (`ExpressionNode` = `{ir, refs}`, `ExistsCondition`) and the
 * DSL-JSON wire grammar (documentation/dsl-json.md).
 *
 * Two tiers:
 *  - VALUE   (`encodeValueExpr`/`decodeValueExpr`): a computed value or an
 *            operand — bare scalar, `{@path}`, `{@id}`, `{@ctx}`, `{@date}`,
 *            `{@value, @type}`,
 *            `{@list}`, or an S-expr array `["op", …]`.
 *  - CONDITION (`encodeCondition`/`decodeCondition`): a boolean where-clause —
 *            path-keyed object (implicit equals / operator map / quantifier),
 *            `{and|or|not}`, or an S-expr array fallback.
 *
 * The codec is pure and shape-aware: it resolves property labels against the
 * supplied `NodeShapeData`, and never touches builder internals. Function and
 * aggregate names are kept verbatim from the IR (e.g. `STRLEN`, `count`) — no
 * name map, lossless round-trip. Round-trip-through-`lower` is the contract.
 */
import {bareNode} from './ContextRef.js';
import type {
  IRExpression,
  IRBinaryOperator,
} from './IntermediateRepresentation.js';
import {assertCondition} from '../expressions/assertCondition.js';
import {
  ExpressionNode,
  ExistsCondition,
  type PropertyRefMap,
  tracedPropertyExpression,
  tracedAliasExpression,
} from '../expressions/ExpressionNode.js';
import type {NodeShapeData} from '../shapes/SHACL.js';
import type {WherePath} from './SelectQuery.js';
import type {PropertyPath} from './PropertyPath.js';
import {OUTER} from './queryScopes.js';
import {
  castLabelOf,
  enterScopedPath,
  inInnerScope,
  scopedPathToString,
  segmentIdsToStringWithCasts,
  shapeByCastLabel,
  walkPathWithCasts,
  walkRelationWithCast,
} from './castPaths.js';
import {findPropertyShapeById, type KnownNode, knownNodeStep, knownNodeStepOf, propertyLabelOf, ROOT_SHAPE_IRI} from '../shapes/nodeShapeData.js';
import {resolveRelationShape} from '../shapes/relationShape.js';
import {getNodeShape, getQueryShapeClass} from '../utils/ShapeClass.js';
import {isLinkedInstance} from '../utils/linkedError.js';
import {isTypedLiteralJSON, type TypedLiteral, type TypedLiteralJSON} from '../extensions/TypedLiteral.js';
import {assertExtensionCall, extensionAggregate, typedLiteralValue} from '../extensions/queryExtensions.js';

// ---------------------------------------------------------------------------
// Wire types
// ---------------------------------------------------------------------------

export type DslJsonScalar = string | number | boolean | null;
/** A node by its IRI; with a path, what is read from there (1.12). */
export type DslJsonRef = {'@id': string; '@path'?: string};
export type DslJsonCtx = {'@ctx': string; '@path'?: string};
export type DslJsonDate = {'@date': string};
/** A literal with its datatype: `{"@value": "POINT(4.89 52.37)", "@type": "http://…#wktLiteral"}` (1.11). */
export type DslJsonTypedLiteral = TypedLiteralJSON;
export type DslJsonList = {'@list': DslJsonValue[]};
export type DslJsonPath = {'@path': string};
export type DslJsonSExpr = [string, ...DslJsonValue[]];
export type DslJsonValue =
  | DslJsonScalar
  | DslJsonRef
  | DslJsonCtx
  | DslJsonDate
  | DslJsonTypedLiteral
  | DslJsonList
  | DslJsonPath
  | DslJsonSExpr;

export type DslJsonOpMap = {[op: string]: DslJsonValue};
/**
 * A DSL-JSON condition: an S-expr array, or a keyed object whose keys are property
 * paths (→ value / operator-map), quantifier keys like `rel.some` (→ a nested
 * condition), or combinators `and`/`or` (→ a condition array) / `not` (→ a
 * condition). The permissive index reflects the structural wire shape.
 */
export type DslJsonCondition =
  | DslJsonSExpr
  | {[key: string]: DslJsonValue | DslJsonOpMap | DslJsonCondition | DslJsonCondition[]};

const ARITHMETIC_OPS = new Set(['+', '-', '*', '/']);
const COMPARISON_OPS = new Set<IRBinaryOperator>([
  '=',
  '!=',
  '>',
  '>=',
  '<',
  '<=',
]);

// Word-operator aliases accepted on input (LLM/human-friendly). Symbols remain
// the canonical/emitted form — these normalize to a symbol on decode.
const OP_ALIASES: Record<string, IRBinaryOperator> = {
  equals: '=',
  notEquals: '!=',
  gt: '>',
  gte: '>=',
  lt: '<',
  lte: '<=',
};

const COMBINATORS = new Set(['and', 'or', 'not']);

// ---------------------------------------------------------------------------
// Path helpers
// ---------------------------------------------------------------------------

/** Property-shape IRIs → a dotted label path. */
export function segmentsToPath(segmentIds: readonly string[]): string {
  return segmentIds.map(propertyLabelOf).join('.');
}

/**
 * A dotted label path (casts allowed: `pets.as(Dog).guardDogLevel`; `^.name` for a path of the
 * scope around this one) → its property-shape IRIs.
 */
export function pathToSegmentIds(shape: NodeShapeData, path: string): string[] {
  const from = enterScopedPath(shape, path);
  if (from.steps.length > 0 && from.path === '') return from.steps;
  return [...from.steps, ...walkPathWithCasts(from.shape, from.path).segments.map((s) => s.id)];
}

/** A path as a value: `{"@path"}`, or one of a known node (`{"@ctx", "@path"}`, `{"@id", "@path"}`). */
function pathValue(shape: NodeShapeData, segmentIds: readonly string[]): DslJsonPath | DslJsonCtx | DslJsonRef {
  const start = knownNodeStepOf(segmentIds[0] ?? '');
  if (!start?.node) return {'@path': scopedPathToString(shape, segmentIds)};
  // The reader starts at the shape it reads the expression on, so another one is named, also for a
  // property the two share: the node is read as an instance of it.
  const read = shapeOfId(start.shape);
  if (!read) throw new Error(`The shape <${start.shape}> of ${JSON.stringify(start.node)} is not registered.`);
  const path = segmentIdsToStringWithCasts(read, segmentIds.slice(1));
  return {...start.node, '@path': read.id === shape.id ? path : `as(${castLabelOf(read)}).${path}`};
}

/** A `{"@ctx", "@path"}` or `{"@id", "@path"}`: the step to its node, and the path from there on the shape it is read as. */
function enterKnownNode(shape: NodeShapeData, json: Record<string, unknown>): {step: string; shape: NodeShapeData; path: string} {
  const {'@path': path, ...node} = json;
  const [kind, ...others] = Object.keys(node);
  if (typeof node[kind] !== 'string' || node[kind] === '' || others.length > 0) {
    throw new Error(`Invalid ${JSON.stringify(json)}: beside "@path" it has "@ctx" (a name) or "@id" (an IRI), as text that is not empty, and nothing else.`);
  }
  const [, cast, from] = (typeof path === 'string' && /^(?:as\([^)]+\)\.)*as\(([^)]+)\)\.([^]*)$/.exec(path)) || [undefined, undefined, path];
  const start = cast === undefined ? shape : shapeByCastLabel(cast, path as string);
  if (typeof from !== 'string' || from.split('.').every((part) => part === '' || part.startsWith('as(')) || from.startsWith(OUTER)) {
    throw new Error(`Invalid "@path" ${JSON.stringify(path)} beside "${kind}": it is a path of one property or more, from that node.`);
  }
  return {step: knownNodeStep(start.id, node as KnownNode), shape: start, path: from};
}

// ---------------------------------------------------------------------------
// refs merging
// ---------------------------------------------------------------------------

function mergeRefs(into: Map<string, readonly string[]>, from: PropertyRefMap): void {
  for (const [k, v] of from) into.set(k, v);
}

// ---------------------------------------------------------------------------
// VALUE tier
// ---------------------------------------------------------------------------

/** Encode an IR expression used as a value/operand into a DSL-JSON value. */
export function encodeValueExpr(
  ir: IRExpression,
  refs: PropertyRefMap,
  /** The root of the expression's paths, which a path through a cast is written against (`as(Dog)`). */
  shape: NodeShapeData,
): DslJsonValue {
  const value = (e: IRExpression) => encodeValueExpr(e, refs, shape);
  switch (ir.kind) {
    case 'literal_expr': {
      const v = ir.value as unknown;
      if (v instanceof Date) return {'@date': v.toISOString()};
      if (ir.datatype !== undefined) return {'@value': String(v), '@type': ir.datatype};
      return v as DslJsonScalar;
    }
    case 'reference_expr':
      if (ir.contextName !== undefined) return {'@ctx': ir.contextName};
      return {'@id': ir.value as string};
    case 'property_expr': {
      const segs = refs.get(ir.sourceAlias);
      return segs ? pathValue(shape, segs) : {'@path': propertyLabelOf(ir.property)};
    }
    case 'alias_expr': {
      const segs = refs.get(ir.alias);
      // A bare alias_expr as a value is the node at the end of the traversal.
      return segs ? pathValue(shape, segs) : {'@path': ir.alias};
    }
    case 'in_expr':
      return [ir.negated ? 'not-in' : 'in', value(ir.value), ...ir.source.list.map(value)];
    case 'binary_expr':
      return [ir.operator, value(ir.left), value(ir.right)];
    case 'logical_expr':
      return [ir.operator, ...ir.expressions.map(value)];
    case 'not_expr':
      return ['not', value(ir.expression)];
    case 'function_expr':
      return [ir.name, ...ir.args.map(value)];
    case 'aggregate_expr':
      return [ir.name, ...ir.args.map(value)];
    default:
      throw new Error(`Cannot encode expression of kind '${(ir as {kind: string}).kind}'`);
  }
}

// Bound S-expr decode recursion so a deeply-nested expression from `fromJSON()`
// cannot exhaust the stack (RangeError DoS). Real expressions nest a handful of
// levels; 128 is far beyond any legitimate query.
const MAX_EXPR_DEPTH = 128;
let _exprDepth = 0;

/** Decode a DSL-JSON value back into an IR expression + its placeholder refs. */
export function decodeValueExpr(
  json: DslJsonValue,
  shape: NodeShapeData,
): {ir: IRExpression; refs: PropertyRefMap} {
  if (++_exprDepth > MAX_EXPR_DEPTH) {
    _exprDepth = 0;
    throw new Error('DSL-JSON expression nested too deeply');
  }
  try {
    return decodeValueExprInner(json, shape);
  } finally {
    _exprDepth--;
  }
}

/** A `{"@value", "@type"}` object as its value: an extension's (`Geo`) when one is registered for the datatype. */
export function decodeTypedLiteral(json: TypedLiteralJSON): TypedLiteral {
  const {'@value': lexical, '@type': datatype} = json;
  if (typeof lexical !== 'string' || typeof datatype !== 'string' || !datatype || Object.keys(json).length !== 2) {
    throw new Error('A typed literal is {"@value": lexical form, "@type": datatype IRI}, both strings.');
  }
  return typedLiteralValue(lexical, datatype);
}

function decodeValueExprInner(
  json: DslJsonValue,
  shape: NodeShapeData,
): {ir: IRExpression; refs: PropertyRefMap} {
  // S-expr array
  if (Array.isArray(json)) {
    const [head, ...operands] = json;
    const refs = new Map<string, readonly string[]>();
    const args = operands.map((o) => {
      const {ir, refs: r} = decodeValueExpr(o, shape);
      mergeRefs(refs, r);
      return ir;
    });
    return {ir: headToIR(head, args), refs};
  }
  // Objects: recognized value-objects
  if (json !== null && typeof json === 'object') {
    const o = json as Record<string, unknown>;
    if ('@id' in o || '@ctx' in o) {
      // With a path in any form it is not the node: read as one, a write would link that.
      if ('@path' in o) {
        const node = enterKnownNode(shape, o);
        const {ir, _refs} = tracedPropertyExpression([node.step, ...pathToSegmentIds(node.shape, node.path)]);
        return {ir, refs: _refs};
      }
      const ir: IRExpression = '@id' in o
        ? {kind: 'reference_expr', value: bareNode(o, '@id')}
        : {kind: 'reference_expr', contextName: bareNode(o, '@ctx')};
      return {ir, refs: new Map()};
    }
    if ('@date' in o) {
      return {ir: {kind: 'literal_expr', value: new Date(o['@date'] as string)}, refs: new Map()};
    }
    if (isTypedLiteralJSON(o)) {
      const {lexical, datatype} = decodeTypedLiteral(o);
      return {ir: {kind: 'literal_expr', value: lexical, datatype}, refs: new Map()};
    }
    if ('@path' in o) {
      return propertyOrAlias(shape, o['@path'] as string);
    }
    if ('@list' in o) {
      throw new Error('A {@list} value is only valid as an in/nin operand');
    }
  }
  // bare scalar literal
  return {ir: {kind: 'literal_expr', value: json as never}, refs: new Map()};
}

/**
 * Resolve a dotted path to its expression node:
 *  - empty path `""` → `alias_expr` (the bare subject, e.g. `p.equals(x)`), and so is `^`, the
 *    subject of the scope around this one;
 *  - any non-empty path → `property_expr` (a property access, relation or not —
 *    `p.bestFriend.equals(x)` compares the property value, no traversal).
 */
function propertyOrAlias(
  shape: NodeShapeData,
  path: string,
): {ir: IRExpression; refs: PropertyRefMap} {
  const segmentIds = path === '' ? [] : pathToSegmentIds(shape, path);
  const node =
    segmentIds.length === 0 || segmentIds[segmentIds.length - 1] === OUTER
      ? tracedAliasExpression(segmentIds)
      : tracedPropertyExpression(segmentIds);
  return {ir: node.ir, refs: node._refs};
}

/** Build an IR node from an S-expr head symbol/name + decoded args. */
function headToIR(head: string, args: IRExpression[]): IRExpression {
  if (QUANTIFIERS.has(head)) throw new Error(`["${head}", …] is a condition by itself, not a value inside an expression.`);
  if (head === 'and' || head === 'or') {
    args.forEach((arg) => assertCondition(arg));
    return {kind: 'logical_expr', operator: head, expressions: args};
  }
  if (head === 'not') {
    assertCondition(args[0]);
    return {kind: 'not_expr', expression: args[0]};
  }
  if (head === 'in' || head === 'not-in') {
    return {kind: 'in_expr', negated: head === 'not-in', value: args[0], source: {list: args.slice(1)}};
  }
  if (COMPARISON_OPS.has(head as IRBinaryOperator) || ARITHMETIC_OPS.has(head)) {
    return {kind: 'binary_expr', operator: head as IRBinaryOperator, left: args[0], right: args[1]};
  }
  if (typeof head === 'string') assertExtensionCall(head);
  if (head === 'count' && args.some((arg, i) => i > 0 || arg.kind === 'reference_expr' || (arg.kind === 'literal_expr' && typeof arg.value !== 'number'))) {
    throw new Error('["count", …] counts the values of one path: a text, null, an object without "@path" or a second argument is refused.');
  }
  if (AGGREGATES.has(head) || (typeof head === 'string' && extensionAggregate(head))) {
    return {kind: 'aggregate_expr', name: head as never, args};
  }
  // default: a named function (verbatim IR function name, e.g. STRLEN)
  return {kind: 'function_expr', name: head, args};
}

const AGGREGATES = new Set(['count', 'sum', 'avg', 'min', 'max']);
const QUANTIFIERS = new Set<unknown>(['some', 'every', 'none']);

// ---------------------------------------------------------------------------
// CONDITION tier
// ---------------------------------------------------------------------------

/** Encode a where-clause node (boolean) into a DSL-JSON condition. */
export function encodeCondition(
  node: ExpressionNode | ExistsCondition,
  shape: NodeShapeData,
): DslJsonCondition {
  if (isLinkedInstance(node, ExistsCondition)) {
    return encodeExists(node, shape);
  }
  return encodeBoolExpr(node.ir, node._refs, shape);
}

function encodeExists(ec: ExistsCondition, shape: NodeShapeData): DslJsonCondition {
  // The relation, then its cast when the members are read as another shape than the relation's
  // own (`p.pets.as(Dog).some(…)` → `pets.as(Dog).some`); the condition's paths start there. The
  // relation of a known node (a query context) is no key: `["some", {"@ctx", "@path"}, condition]`.
  const {'@path': path, ...node} = pathValue(shape, ec.pathSegmentIds) as DslJsonPath;
  let rel = path;
  const quantify = (kind: 'some' | 'none' | 'every', condition: DslJsonCondition): DslJsonCondition =>
    (Object.keys(node).length > 0 ? [kind, {...node, '@path': rel}, condition] : {[`${rel}.${kind}`]: condition}) as DslJsonCondition;
  const relation = ec.pathSegmentIds.length ? findPropertyShapeById(ec.pathSegmentIds[ec.pathSegmentIds.length - 1]) : undefined;
  const natural = relation ? relationMemberShape(relation) : undefined;
  const cast = ec.memberShapeId && ec.memberShapeId !== natural?.id ? shapeOfId(ec.memberShapeId) : undefined;
  if (cast) rel = `${rel}.as(${castLabelOf(cast)})`;
  const member = cast ?? natural ?? rootShape();
  let base: DslJsonCondition;
  if (isLinkedInstance(ec.predicate, ExistsCondition)) {
    // An inner quantifier, on the member's shape. every(fn) was built as NOT EXISTS(NOT fn),
    // which is `none` of the negated inner one: the same members.
    base = quantify(ec.negated ? 'none' : 'some', inInnerScope(shape, () => encodeCondition(ec.predicate, member)));
  } else {
    let quantifier: 'some' | 'none' | 'every';
    let predIr = ec.predicate.ir;
    const predRefs = ec.predicate._refs;
    if (!ec.negated) {
      quantifier = 'some';
    } else if (predIr.kind === 'not_expr') {
      // every(fn) was built as NOT EXISTS(NOT fn) — unwrap the inner predicate.
      quantifier = 'every';
      predIr = predIr.expression;
    } else {
      quantifier = 'none';
    }
    base = quantify(quantifier, inInnerScope(shape, () => encodeBoolExpr(predIr, predRefs, member)));
  }
  // Fold any chained and/or conditions into nested logical combinators.
  for (const {op, condition} of ec.chain) {
    const c = encodeCondition(
      isLinkedInstance(condition, ExistsCondition) ? condition : (condition as ExpressionNode),
      shape,
    );
    base = {[op]: [base, c]} as DslJsonCondition;
  }
  return base;
}

/** Encode a boolean IR expression into a DSL-JSON condition (path-keyed where possible). */
function encodeBoolExpr(
  ir: IRExpression,
  refs: PropertyRefMap,
  shape: NodeShapeData,
): DslJsonCondition {
  if (ir.kind === 'logical_expr') {
    if (ir.expressions.some(isBareValue)) return encodeValueExpr(ir, refs, shape) as DslJsonCondition;
    const parts = ir.expressions.map((e) => encodeBoolExpr(e, refs, shape));
    if (ir.operator === 'and') {
      const merged = tryMergeAnd(parts);
      if (merged) return merged;
    }
    return {[ir.operator]: parts} as DslJsonCondition;
  }
  if (ir.kind === 'not_expr') {
    if (isBareValue(ir.expression)) return encodeValueExpr(ir, refs, shape) as DslJsonCondition;
    return {not: encodeBoolExpr(ir.expression, refs, shape)};
  }
  if (ir.kind === 'in_expr') {
    const key = pathKeyOf(ir.value, refs, shape);
    if (key !== null) {
      const list = ir.source.list.map((e) => encodeValueExpr(e, refs, shape));
      return {[key]: {[ir.negated ? 'notOneOf' : 'oneOf']: list}} as DslJsonCondition;
    }
  }
  if (ir.kind === 'binary_expr' && COMPARISON_OPS.has(ir.operator)) {
    const key = pathKeyOf(ir.left, refs, shape);
    if (key !== null) {
      const value = encodeValueExpr(ir.right, refs, shape);
      if (ir.operator === '=') return {[key]: value};
      return {[key]: {[ir.operator]: value}};
    }
  }
  // A bare value as the whole condition: an `and` of one, the S-expr that says it.
  if (isBareValue(ir)) return ['and', encodeValueExpr(ir, refs, shape)];
  // Fallback: S-expr (boolean expression that isn't a simple path-keyed shape).
  return encodeValueExpr(ir, refs, shape) as DslJsonCondition;
}

/**
 * A value that is a condition by itself, such as a boolean property (`p.isActive.and(…)`). It has
 * no keyed form (`{"@path": …}` reads as a property named `@path`), so the and/or/not that holds
 * it is written as an S-expr, whose operands are values.
 */
const isBareValue = (ir: IRExpression): boolean =>
  ir.kind === 'property_expr' || ir.kind === 'alias_expr' || ir.kind === 'literal_expr' || ir.kind === 'reference_expr';

/**
 * A path key for a left operand that is a single property/alias/context property. A path that
 * is a combinator name (a property labelled `and`) has none: it would be read as the combinator,
 * so the condition is written as an S-expr.
 */
function pathKeyOf(ir: IRExpression, refs: PropertyRefMap, shape: NodeShapeData): string | null {
  const key = pathKeyOfOperand(ir, refs, shape);
  return key !== null && COMBINATORS.has(key) ? null : key;
}

function pathKeyOfOperand(ir: IRExpression, refs: PropertyRefMap, shape: NodeShapeData): string | null {
  const segs = ir.kind === 'property_expr' ? refs.get(ir.sourceAlias) : ir.kind === 'alias_expr' ? refs.get(ir.alias) : undefined;
  // A path of a known node (a query context) has no key: such a condition is an S-expr.
  if (segs) return knownNodeStepOf(segs[0] ?? '') ? null : scopedPathToString(shape, segs);
  return ir.kind === 'property_expr' ? propertyLabelOf(ir.property) : null;
}

/** Merge AND conjuncts into one path-keyed object iff all are distinct single-key path conditions. */
function tryMergeAnd(parts: DslJsonCondition[]): DslJsonCondition | null {
  const out: Record<string, unknown> = {};
  for (const p of parts) {
    if (Array.isArray(p) || typeof p !== 'object' || p === null) return null;
    const keys = Object.keys(p);
    if (keys.length !== 1) return null;
    const k = keys[0];
    if (COMBINATORS.has(k) || k in out) return null;
    out[k] = (p as Record<string, unknown>)[k];
  }
  return out as DslJsonCondition;
}

/** Decode a DSL-JSON condition into a runtime WherePath (`{expressionNode}` | `{existsCondition}`). */
export function decodeCondition(json: DslJsonCondition, shape: NodeShapeData): WherePath {
  const node = decodeConditionNode(json, shape);
  return isLinkedInstance(node, ExistsCondition)
    ? ({existsCondition: node} as WherePath)
    : ({expressionNode: node} as WherePath);
}

function decodeConditionNode(
  json: DslJsonCondition,
  shape: NodeShapeData,
): ExpressionNode | ExistsCondition {
  if (Array.isArray(json)) {
    // A quantifier over a relation of a known node.
    if (QUANTIFIERS.has(json[0])) {
      const [kind, of, condition, ...others] = json as unknown[];
      if (!of || typeof of !== 'object' || !condition || typeof condition !== 'object' || others.length > 0) {
        throw new Error(`A quantifier is ["${kind}", {"@ctx": …, "@path": relation}, condition]; one of the queried node is a key ("friends.${kind}").`);
      }
      const node = enterKnownNode(shape, of as Record<string, unknown>);
      return decodeQuantifier(kind as string, [node.step], node.shape, node.path, condition as DslJsonCondition, shape);
    }
    // S-expr fallback
    const {ir, refs} = decodeValueExpr(json, shape);
    return new ExpressionNode(ir, refs);
  }
  const o = json as Record<string, unknown>;
  const keys = Object.keys(o);

  // Combinators
  if (keys.length === 1 && COMBINATORS.has(keys[0])) {
    const k = keys[0];
    if (k === 'not') {
      const inner = decodeConditionNode(o.not as DslJsonCondition, shape);
      if (isLinkedInstance(inner, ExistsCondition)) return inner.not();
      return new ExpressionNode({kind: 'not_expr', expression: inner.ir}, inner._refs);
    }
    // and / or
    const elems = (o[k] as DslJsonCondition[]).map((c) => decodeConditionNode(c, shape));
    // An exists-chain: the first quantifier leads and the other operands fold onto it in order
    // (and/or are commutative in a filter, so `{"and": [{"name": …}, {"friends.some": …}]}` is
    // the same condition).
    const lead = elems.findIndex((e) => isLinkedInstance(e, ExistsCondition));
    if (lead >= 0) {
      let ec = elems[lead] as ExistsCondition;
      elems.forEach((e, i) => {
        if (i !== lead) ec = k === 'and' ? ec.and(e) : ec.or(e);
      });
      return ec;
    }
    const refs = new Map<string, readonly string[]>();
    const expressions = elems.map((e) => {
      mergeRefs(refs, (e as ExpressionNode)._refs);
      return (e as ExpressionNode).ir;
    });
    return new ExpressionNode({kind: 'logical_expr', operator: k as 'and' | 'or', expressions}, refs);
  }

  // Single quantifier key: "rel.some" | "rel.every" | "rel.none"
  if (keys.length === 1) {
    const q = matchQuantifier(keys[0]);
    if (q) {
      const from = enterScopedPath(shape, q.rel);
      return decodeQuantifier(q.kind, from.steps, from.shape, from.path, o[keys[0]] as DslJsonCondition, shape);
    }
  }

  // There is no empty condition in the DSL: `{}` would lower to an empty FILTER().
  if (keys.length === 0) {
    throw new Error(
      'DSL-JSON: an empty condition {} is not a condition (in a where, a quantifier or a filter). ' +
        'Leave it out, or state the condition.',
    );
  }

  // Path-keyed condition(s): one or more `path: value|opMap` → AND of comparisons.
  const refs = new Map<string, readonly string[]>();
  const comparisons: IRExpression[] = [];
  for (const key of keys) {
    const left = propertyOrAlias(shape, key);
    mergeRefs(refs, left.refs);
    const v = o[key];
    for (const cmp of comparisonsFor(left.ir, v, shape, refs)) comparisons.push(cmp);
  }
  const ir =
    comparisons.length === 1
      ? comparisons[0]
      : {kind: 'logical_expr' as const, operator: 'and' as const, expressions: comparisons};
  return new ExpressionNode(ir, refs);
}

/** A quantifier over the relation `path` leads to from `start`, reached by `steps`, in a condition on a node of `shape`. */
function decodeQuantifier(
  kind: string, steps: readonly string[], start: NodeShapeData, path: string, condition: DslJsonCondition, shape: NodeShapeData,
): ExistsCondition {
  const {relation, cast} = walkRelationWithCast(start, path);
  const segmentIds = [...steps, ...relation.segments.map((s) => s.id)];
  // The condition is on a member: its paths are the member shape's (the cast's, if any).
  const member = cast ?? memberShapeOf(relation);
  const predicate = inInnerScope(shape, () => decodeConditionNode(condition, member));
  if (kind !== 'every') return new ExistsCondition(segmentIds, predicate, kind === 'none', [], member.id);
  // every(fn) = NOT EXISTS(NOT fn)
  return new ExistsCondition(
    segmentIds,
    isLinkedInstance(predicate, ExistsCondition)
      ? predicate.not()
      : new ExpressionNode({kind: 'not_expr', expression: predicate.ir}, predicate._refs),
    true,
    [],
    member.id,
  );
}

function comparisonsFor(
  left: IRExpression,
  value: unknown,
  shape: NodeShapeData,
  refs: Map<string, readonly string[]>,
): IRExpression[] {
  // Membership: { "oneOf": [...] } / { "notOneOf": [...] } → IN / NOT IN.
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const o = value as Record<string, unknown>;
    if (Array.isArray(o.oneOf) || Array.isArray(o.notOneOf)) {
      const negated = Array.isArray(o.notOneOf);
      const listRaw = (negated ? o.notOneOf : o.oneOf) as DslJsonValue[];
      const list = listRaw.map((el) => {
        const r = decodeValueExpr(el, shape);
        mergeRefs(refs, r.refs);
        return r.ir;
      });
      return [{kind: 'in_expr', negated, value: left, source: {list}}];
    }
  }
  // operator map: { ">": 18, "<": 65 } (symbols) or { "gt": 18 } (word aliases)
  if (isOpMap(value)) {
    return Object.entries(value as DslJsonOpMap).map(([op, v]) => {
      const r = decodeValueExpr(v as DslJsonValue, shape);
      mergeRefs(refs, r.refs);
      const operator = (OP_ALIASES[op] ?? op) as IRBinaryOperator;
      return {kind: 'binary_expr', operator, left, right: r.ir};
    });
  }
  // implicit equals
  const r = decodeValueExpr(value as DslJsonValue, shape);
  mergeRefs(refs, r.refs);
  return [{kind: 'binary_expr', operator: '=', left, right: r.ir}];
}

/** An object whose keys are all operator symbols (not a recognized value-object). */
function isOpMap(value: unknown): boolean {
  if (Array.isArray(value) || value === null || typeof value !== 'object') return false;
  const keys = Object.keys(value as object);
  if (keys.length === 0) return false;
  if (keys.some((k) => k === '@id' || k === '@ctx' || k === '@path' || k === '@date' || k === '@value' || k === '@list')) {
    return false;
  }
  // Comparison operators (symbols) or their word aliases (`equals`/`gt`/…) form
  // an op-map. `in`/`nin` are handled separately (oneOf/notOneOf, see decode).
  return keys.every(
    (k) => COMPARISON_OPS.has(k as IRBinaryOperator) || k in OP_ALIASES,
  );
}

/**
 * The shape of a relation's members, as the DSL resolves it: its `sh:node`, or the shape targeting
 * its `sh:class`; else core's root `Shape`, so `equals`/`id` work and any other path is refused.
 * Never the outer shape, whose same-label properties would bind silently.
 */
function memberShapeOf(relation: PropertyPath): NodeShapeData {
  const last = relation.segments[relation.segments.length - 1];
  return (last && relationMemberShape(last)) ?? rootShape();
}

/** The member shape of a relation as the DSL resolves it (`sh:node`, else the shape targeting `sh:class`). */
export function relationMemberShape(relation: Parameters<typeof resolveRelationShape>[0]): NodeShapeData | undefined {
  const {shapeId} = resolveRelationShape(relation);
  return shapeId ? shapeOfId(shapeId) : undefined;
}

function shapeOfId(id: string): NodeShapeData | undefined {
  return getQueryShapeClass(id)?.shape ?? getNodeShape(id);
}

function rootShape(): NodeShapeData {
  const root = getNodeShape(ROOT_SHAPE_IRI);
  if (!root) throw new Error(`DSL-JSON: core's root Shape (${ROOT_SHAPE_IRI}) is not registered.`);
  return root;
}

function matchQuantifier(
  key: string,
): {rel: string; kind: 'some' | 'every' | 'none'} | null {
  for (const kind of ['some', 'every', 'none'] as const) {
    if (key.endsWith(`.${kind}`)) {
      return {rel: key.slice(0, -(kind.length + 1)), kind};
    }
  }
  return null;
}

/** A quantifier predicate decodes to an ExpressionNode (its inner boolean). */
