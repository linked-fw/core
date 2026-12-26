import type {
  IRBinaryOperator,
  IRExpression,
} from '../queries/IntermediateRepresentation.js';
import {PendingQueryContext} from '../queries/QueryContext.js';
import {assertCondition} from './assertCondition.js';
import type {BaseExpressionMethods} from './ExpressionMethods.js';
import {TO_EXPRESSION} from './toExpression.js';
import {isTypedLiteral, type TypedLiteral} from '../extensions/TypedLiteral.js';
import {assertExtensionCall, extensionAggregate} from '../extensions/queryExtensions.js';
import {brandLinkedClass, isLinkedInstance} from '../utils/linkedError.js';
import {sharedState} from '../utils/sharedState.js';

export type ExpressionInput =
  | ExpressionNode
  | string
  | number
  | boolean
  | Date
  | TypedLiteral
  | PendingQueryContext
  | TracedPath;

/** A path of a query under construction, as an argument (see {@link TO_EXPRESSION}). */
export type TracedPath = {[TO_EXPRESSION](): ExpressionNode};

function isTracedPath(input: unknown): input is TracedPath {
  return !!input && typeof input === 'object' && typeof (input as Partial<TracedPath>)[TO_EXPRESSION] === 'function';
}

/** What a part of `and` and `or` may be: of the paths, those of a literal property, not a relation. */
export type ConditionInput =
  | ExpressionNode
  | boolean
  | PendingQueryContext
  | (TracedPath & Pick<BaseExpressionMethods, 'defaultTo'>);

/** The expression of an argument that is one (an expression, or a path of the query), or undefined. */
function expressionOf(input: unknown): ExpressionNode | undefined {
  if (isLinkedInstance(input, ExpressionNode)) return input;
  return isTracedPath(input) ? input[TO_EXPRESSION]() : undefined;
}

/**
 * Map from placeholder sourceAlias → PropertyShapeData ID segments.
 * Used to track unresolved property references from proxy tracing
 * that need to be resolved during IR lowering.
 */
export type PropertyRefMap = ReadonlyMap<string, readonly string[]>;

const VALID_REGEX_FLAGS = new Set(['i', 'm', 's']);

function validateRegexFlags(flags: string | undefined): void {
  if (!flags) return;
  for (const ch of flags) {
    if (!VALID_REGEX_FLAGS.has(ch)) {
      throw new Error(
        `Unsupported regex flag "${ch}". Only "i", "m", "s" are supported.`,
      );
    }
  }
}

export function toIRExpression(input: ExpressionInput): IRExpression {
  const expression = expressionOf(input);
  if (expression) return expression.ir;
  if (typeof input === 'string')
    return {kind: 'literal_expr', value: input};
  if (typeof input === 'number')
    return {kind: 'literal_expr', value: input};
  if (typeof input === 'boolean')
    return {kind: 'literal_expr', value: input};
  // The `Date` is carried through as a Date, NOT flattened to its ISO string.
  // `IRLiteralValue` admits one, and the SPARQL layer needs the JS type to know
  // it must emit a TYPED literal: a plain `"2020-01-01T00:00:00.000Z"` never
  // equals the `^^xsd:dateTime` term the mutation side writes, so flattening
  // here made every date comparison silently match nothing.
  if (input instanceof Date) return {kind: 'literal_expr', value: input};
  if (isTypedLiteral(input)) return {kind: 'literal_expr', value: input.lexical, datatype: input.datatype};
  // A live query-context reference → carry the name; `lower()` resolves it.
  if (isLinkedInstance(input, PendingQueryContext))
    return {kind: 'reference_expr', contextName: input.contextName};
  if (typeof input === 'object' && input !== null && 'id' in input)
    return {kind: 'reference_expr', value: (input as {id: string}).id};
  throw new Error(`Invalid expression input: ${input}`);
}

/** An argument as an expression of its own, with the paths it reads. */
export function toExpression(input: ExpressionInput): ExpressionNode {
  return expressionOf(input) ?? new ExpressionNode(toIRExpression(input));
}

/**
 * The property references of all arguments, for an expression built from them: without these a path
 * among them (`p.name`) stays tied to no node.
 */
export function mergedRefs(inputs: readonly ExpressionInput[]): PropertyRefMap {
  const merged = new Map<string, readonly string[]>();
  for (const input of inputs) for (const [k, v] of expressionOf(input)?._refs ?? []) merged.set(k, v);
  return merged;
}

function binary(
  op: IRBinaryOperator,
  left: IRExpression,
  right: ExpressionInput,
): IRExpression {
  return {kind: 'binary_expr', operator: op, left, right: toIRExpression(right)};
}

function fnExpr(name: string, ...args: IRExpression[]): IRExpression {
  return {kind: 'function_expr', name, args};
}

export class ExpressionNode {
  /** Property reference map for unresolved proxy-traced property references. */
  readonly _refs: PropertyRefMap;

  constructor(
    public readonly ir: IRExpression,
    refs?: PropertyRefMap,
  ) {
    this._refs = refs ?? new Map();
  }

  /** Create a derived node that merges refs from this and other inputs. */
  private _derive(ir: IRExpression, ...others: ExpressionInput[]): ExpressionNode {
    return new ExpressionNode(ir, new Map([...this._refs, ...mergedRefs(others)]));
  }

  /** Create a derived node with no additional inputs. */
  private _wrap(ir: IRExpression): ExpressionNode {
    return new ExpressionNode(ir, this._refs);
  }

  // ---------------------------------------------------------------------------
  // Arithmetic
  // ---------------------------------------------------------------------------

  plus(n: ExpressionInput): ExpressionNode {
    return this._derive(binary('+', this.ir, n), n);
  }

  minus(n: ExpressionInput): ExpressionNode {
    return this._derive(binary('-', this.ir, n), n);
  }

  times(n: ExpressionInput): ExpressionNode {
    return this._derive(binary('*', this.ir, n), n);
  }

  divide(n: ExpressionInput): ExpressionNode {
    return this._derive(binary('/', this.ir, n), n);
  }

  abs(): ExpressionNode {
    return this._wrap(fnExpr('ABS', this.ir));
  }

  round(): ExpressionNode {
    return this._wrap(fnExpr('ROUND', this.ir));
  }

  ceil(): ExpressionNode {
    return this._wrap(fnExpr('CEIL', this.ir));
  }

  floor(): ExpressionNode {
    return this._wrap(fnExpr('FLOOR', this.ir));
  }

  power(n: number): ExpressionNode {
    if (!Number.isInteger(n) || n < 1) {
      throw new Error(
        `power() exponent must be a positive integer, got ${n}`,
      );
    }
    if (n > 20) {
      throw new Error(
        `power() exponent must be ≤ 20 to avoid query bloat, got ${n}`,
      );
    }
    if (n === 1) return new ExpressionNode(this.ir, this._refs);
    let result: IRExpression = this.ir;
    for (let i = 1; i < n; i++) {
      result = {kind: 'binary_expr', operator: '*', left: result, right: this.ir};
    }
    return new ExpressionNode(result, this._refs);
  }

  // ---------------------------------------------------------------------------
  // Comparison (short + long aliases)
  // ---------------------------------------------------------------------------

  eq(v: ExpressionInput): ExpressionNode {
    return this._derive(binary('=', this.ir, v), v);
  }
  equals(v: ExpressionInput): ExpressionNode {
    return this.eq(v);
  }

  neq(v: ExpressionInput): ExpressionNode {
    return this._derive(binary('!=', this.ir, v), v);
  }
  notEquals(v: ExpressionInput): ExpressionNode {
    return this.neq(v);
  }

  gt(v: ExpressionInput): ExpressionNode {
    return this._derive(binary('>', this.ir, v), v);
  }
  greaterThan(v: ExpressionInput): ExpressionNode {
    return this.gt(v);
  }

  gte(v: ExpressionInput): ExpressionNode {
    return this._derive(binary('>=', this.ir, v), v);
  }
  greaterThanOrEqual(v: ExpressionInput): ExpressionNode {
    return this.gte(v);
  }

  lt(v: ExpressionInput): ExpressionNode {
    return this._derive(binary('<', this.ir, v), v);
  }
  lessThan(v: ExpressionInput): ExpressionNode {
    return this.lt(v);
  }

  lte(v: ExpressionInput): ExpressionNode {
    return this._derive(binary('<=', this.ir, v), v);
  }
  lessThanOrEqual(v: ExpressionInput): ExpressionNode {
    return this.lte(v);
  }

  // ---------------------------------------------------------------------------
  // Membership — `value IN (…)` / `NOT IN (…)`
  // ---------------------------------------------------------------------------

  /** True when this value is one of `values` (SPARQL `IN`). Empty list → matches nothing. */
  oneOf(values: ExpressionInput[]): ExpressionNode {
    return this._derive(
      {kind: 'in_expr', negated: false, value: this.ir, source: {list: values.map(toIRExpression)}},
      ...values,
    );
  }
  /** True when this value is NOT one of `values` (SPARQL `NOT IN`). Empty list → matches everything. */
  notOneOf(values: ExpressionInput[]): ExpressionNode {
    return this._derive(
      {kind: 'in_expr', negated: true, value: this.ir, source: {list: values.map(toIRExpression)}},
      ...values,
    );
  }

  // ---------------------------------------------------------------------------
  // String
  // ---------------------------------------------------------------------------

  concat(...parts: ExpressionInput[]): ExpressionNode {
    return this._derive(
      fnExpr('CONCAT', this.ir, ...parts.map(toIRExpression)),
      ...parts,
    );
  }

  contains(s: ExpressionInput): ExpressionNode {
    return this._derive(fnExpr('CONTAINS', this.ir, toIRExpression(s)), s);
  }

  startsWith(s: ExpressionInput): ExpressionNode {
    return this._derive(fnExpr('STRSTARTS', this.ir, toIRExpression(s)), s);
  }

  endsWith(s: ExpressionInput): ExpressionNode {
    return this._derive(fnExpr('STRENDS', this.ir, toIRExpression(s)), s);
  }

  substr(start: number, len?: number): ExpressionNode {
    const args: IRExpression[] = [
      this.ir,
      {kind: 'literal_expr', value: start},
    ];
    if (len !== undefined) {
      args.push({kind: 'literal_expr', value: len});
    }
    return this._wrap(fnExpr('SUBSTR', ...args));
  }

  before(s: ExpressionInput): ExpressionNode {
    return this._derive(fnExpr('STRBEFORE', this.ir, toIRExpression(s)), s);
  }

  after(s: ExpressionInput): ExpressionNode {
    return this._derive(fnExpr('STRAFTER', this.ir, toIRExpression(s)), s);
  }

  replace(pat: string, rep: string, flags?: string): ExpressionNode {
    validateRegexFlags(flags);
    const args: IRExpression[] = [
      this.ir,
      {kind: 'literal_expr', value: pat},
      {kind: 'literal_expr', value: rep},
    ];
    if (flags) {
      args.push({kind: 'literal_expr', value: flags});
    }
    return this._wrap(fnExpr('REPLACE', ...args));
  }

  ucase(): ExpressionNode {
    return this._wrap(fnExpr('UCASE', this.ir));
  }

  lcase(): ExpressionNode {
    return this._wrap(fnExpr('LCASE', this.ir));
  }

  strlen(): ExpressionNode {
    return this._wrap(fnExpr('STRLEN', this.ir));
  }

  encodeForUri(): ExpressionNode {
    return this._wrap(fnExpr('ENCODE_FOR_URI', this.ir));
  }

  matches(pat: string, flags?: string): ExpressionNode {
    validateRegexFlags(flags);
    const args: IRExpression[] = [
      this.ir,
      {kind: 'literal_expr', value: pat},
    ];
    if (flags) {
      args.push({kind: 'literal_expr', value: flags});
    }
    return this._wrap(fnExpr('REGEX', ...args));
  }

  // ---------------------------------------------------------------------------
  // Date/Time
  // ---------------------------------------------------------------------------

  year(): ExpressionNode { return this._wrap(fnExpr('YEAR', this.ir)); }
  month(): ExpressionNode { return this._wrap(fnExpr('MONTH', this.ir)); }
  day(): ExpressionNode { return this._wrap(fnExpr('DAY', this.ir)); }
  hours(): ExpressionNode { return this._wrap(fnExpr('HOURS', this.ir)); }
  minutes(): ExpressionNode { return this._wrap(fnExpr('MINUTES', this.ir)); }
  seconds(): ExpressionNode { return this._wrap(fnExpr('SECONDS', this.ir)); }
  timezone(): ExpressionNode { return this._wrap(fnExpr('TIMEZONE', this.ir)); }
  tz(): ExpressionNode { return this._wrap(fnExpr('TZ', this.ir)); }

  // ---------------------------------------------------------------------------
  // Logical
  // ---------------------------------------------------------------------------

  and(expr: ConditionInput): ExpressionNode {
    return this._logical('and', expr);
  }

  or(expr: ConditionInput): ExpressionNode {
    return this._logical('or', expr);
  }

  private _logical(operator: 'and' | 'or', expr: ConditionInput): ExpressionNode {
    const expressions = [this.ir, toIRExpression(expr)];
    expressions.forEach((e) => assertCondition(e));
    return this._derive({kind: 'logical_expr', operator, expressions}, expr);
  }

  /** A missing value is not true, so `.not()` of a boolean property holds for it. */
  not(): ExpressionNode {
    assertCondition(this.ir);
    return this._wrap({kind: 'not_expr', expression: this.ir});
  }

  // ---------------------------------------------------------------------------
  // Null-handling
  // ---------------------------------------------------------------------------

  isDefined(): ExpressionNode {
    return this._wrap(fnExpr('BOUND', this.ir));
  }

  isNotDefined(): ExpressionNode {
    return this._wrap({
      kind: 'not_expr',
      expression: fnExpr('BOUND', this.ir),
    });
  }

  defaultTo(fallback: ExpressionInput): ExpressionNode {
    return this._derive(fnExpr('COALESCE', this.ir, toIRExpression(fallback)), fallback);
  }

  // ---------------------------------------------------------------------------
  // RDF introspection
  // ---------------------------------------------------------------------------

  lang(): ExpressionNode { return this._wrap(fnExpr('LANG', this.ir)); }
  datatype(): ExpressionNode { return this._wrap(fnExpr('DATATYPE', this.ir)); }

  // ---------------------------------------------------------------------------
  // Type casting / checking
  // ---------------------------------------------------------------------------

  str(): ExpressionNode { return this._wrap(fnExpr('STR', this.ir)); }
  iri(): ExpressionNode { return this._wrap(fnExpr('IRI', this.ir)); }
  isIri(): ExpressionNode { return this._wrap(fnExpr('isIRI', this.ir)); }
  isLiteral(): ExpressionNode { return this._wrap(fnExpr('isLiteral', this.ir)); }
  isBlank(): ExpressionNode { return this._wrap(fnExpr('isBlank', this.ir)); }
  isNumeric(): ExpressionNode { return this._wrap(fnExpr('isNumeric', this.ir)); }

  // ---------------------------------------------------------------------------
  // Hash
  // ---------------------------------------------------------------------------

  md5(): ExpressionNode { return this._wrap(fnExpr('MD5', this.ir)); }
  sha256(): ExpressionNode { return this._wrap(fnExpr('SHA256', this.ir)); }
  sha512(): ExpressionNode { return this._wrap(fnExpr('SHA512', this.ir)); }

  // ---------------------------------------------------------------------------
  // Aggregates (a select's projection; per group in a grouped select, else per row)
  // ---------------------------------------------------------------------------

  /** How many distinct values (SPARQL `COUNT(DISTINCT …)`). */
  countDistinct(): AggregateExpression<number> {
    return new AggregateExpression<number>({kind: 'aggregate_expr', name: 'count', args: [this.ir]}, this._refs);
  }

  /** The smallest value (SPARQL `MIN`). */
  min(): AggregateExpression<unknown> {
    return new AggregateExpression({kind: 'aggregate_expr', name: 'min', args: [this.ir]}, this._refs);
  }

  /** The largest value (SPARQL `MAX`). */
  max(): AggregateExpression<unknown> {
    return new AggregateExpression({kind: 'aggregate_expr', name: 'max', args: [this.ir]}, this._refs);
  }
}
brandLinkedClass(ExpressionNode, '@_linked/core', 'ExpressionNode');

/**
 * An expression whose value type is known: what an extension's functions answer
 * (`p.location.distanceTo(here)` is a `ValueExpression<number>`), so a select's row type says
 * `number` rather than what any other expression says.
 */
export class ValueExpression<T = unknown> extends ExpressionNode {
  /** Type-level only: the value this expression answers. Never set. */
  declare readonly __expressionValue: T;

  private asValue(node: ExpressionNode): ValueExpression<number> {
    return new ValueExpression<number>(node.ir, node._refs);
  }
  plus(n: ExpressionInput): ValueExpression<number> { return this.asValue(super.plus(n)); }
  minus(n: ExpressionInput): ValueExpression<number> { return this.asValue(super.minus(n)); }
  times(n: ExpressionInput): ValueExpression<number> { return this.asValue(super.times(n)); }
  divide(n: ExpressionInput): ValueExpression<number> { return this.asValue(super.divide(n)); }
  power(n: number): ValueExpression<number> { return this.asValue(super.power(n)); }
  abs(): ValueExpression<number> { return this.asValue(super.abs()); }
  round(): ValueExpression<number> { return this.asValue(super.round()); }
  ceil(): ValueExpression<number> { return this.asValue(super.ceil()); }
  floor(): ValueExpression<number> { return this.asValue(super.floor()); }
}

/**
 * A call of an extension's function (`geo.distance`) or aggregate over `args`, as an expression of
 * the given class. What an extension's expression classes build their methods from.
 */
export function extensionCall<E extends ExpressionNode>(
  Expression: new (ir: IRExpression, refs?: PropertyRefMap) => E,
  name: string,
  ...args: ExpressionInput[]
): E {
  assertExtensionCall(name);
  const refs = mergedRefs(args);
  const irArgs = args.map(toIRExpression);
  return new Expression(
    extensionAggregate(name)
      ? {kind: 'aggregate_expr', name: name as `${string}.${string}`, args: irArgs}
      : {kind: 'function_expr', name, args: irArgs},
    refs,
  );
}

/**
 * An aggregate in a select's projection: `Expr.count()`, `p.age.max()`, `p.tags.size()`'s
 * siblings. `T` is the value the aggregate answers (`number` for a count, the value type for
 * `min`/`max`), which is what a select's row type reads. Its comparison methods (`gt`, …) build
 * a group filter (`.having('n', (n) => n.gt(1))`).
 */
export class AggregateExpression<T = unknown> extends ExpressionNode {
  /** Type-level only: the value this aggregate answers. Never set. */
  declare readonly __aggregateValue: T;

  // Arithmetic on a numeric aggregate is still an aggregate (`Expr.count().plus(1)`), so a
  // grouped select reads it as one. Its operand is a number or another numeric aggregate: a
  // member's own value would not be one value per group. On a date or string aggregate these
  // are not available (SPARQL has no `dateTime + 1`).
  plus(this: AggregateExpression<number>, n: number | AggregateExpression<number>): AggregateExpression<number> { return this.asAggregate(super.plus(n)); }
  minus(this: AggregateExpression<number>, n: number | AggregateExpression<number>): AggregateExpression<number> { return this.asAggregate(super.minus(n)); }
  times(this: AggregateExpression<number>, n: number | AggregateExpression<number>): AggregateExpression<number> { return this.asAggregate(super.times(n)); }
  divide(this: AggregateExpression<number>, n: number | AggregateExpression<number>): AggregateExpression<number> { return this.asAggregate(super.divide(n)); }
  abs(this: AggregateExpression<number>): AggregateExpression<number> { return this.asAggregate(super.abs()); }
  round(this: AggregateExpression<number>): AggregateExpression<number> { return this.asAggregate(super.round()); }
  ceil(this: AggregateExpression<number>): AggregateExpression<number> { return this.asAggregate(super.ceil()); }
  floor(this: AggregateExpression<number>): AggregateExpression<number> { return this.asAggregate(super.floor()); }

  private asAggregate(node: ExpressionNode): AggregateExpression<number> {
    return new AggregateExpression<number>(node.ir, node._refs);
  }
}
brandLinkedClass(AggregateExpression, '@_linked/core', 'AggregateExpression');


// ---------------------------------------------------------------------------
// Proxy tracing helpers
// ---------------------------------------------------------------------------

/** Shared by every loaded copy of core: an expression may combine references two copies made. */
const refState = sharedState('@_linked/core', 'ExpressionNode.refs', () => ({next: 0}));

/**
 * Create an ExpressionNode from a proxy-traced property access.
 * Uses a placeholder sourceAlias that gets resolved during IR lowering.
 *
 * The segments array maps to a property path (e.g. ['bestFriend', 'name']).
 * Only the last segment becomes the property_expr's .property; earlier segments
 * are stored in the refs map and resolved as traversals during lowering.
 */
export function tracedPropertyExpression(
  segmentIds: readonly string[],
): ExpressionNode {
  const placeholder = `__ref_${refState.next++}__`;
  const lastSegment = segmentIds[segmentIds.length - 1];
  const ir: IRExpression = {
    kind: 'property_expr',
    sourceAlias: placeholder,
    property: lastSegment,
  };
  const refs = new Map<string, readonly string[]>([[placeholder, segmentIds]]);
  return new ExpressionNode(ir, refs);
}

/**
 * Create a traced expression that resolves to an alias reference (the entity itself,
 * not a property on it). Used for root shape comparisons like `p.equals(entity)`.
 * The traversalSegmentIds are walked to resolve the alias, then the result is alias_expr.
 */
export function tracedAliasExpression(
  traversalSegmentIds: readonly string[],
): ExpressionNode {
  const placeholder = `__alias_ref_${refState.next++}__`;
  const ir: IRExpression = {
    kind: 'alias_expr',
    alias: placeholder,
  };
  const refs = new Map<string, readonly string[]>([[placeholder, traversalSegmentIds]]);
  return new ExpressionNode(ir, refs);
}

/** The alias a path starts at, and the path from there: each leading `^` leaves one scope. */
export function enterOuterScope(
  segments: readonly string[],
  rootAlias: string,
  outerAliases: readonly string[],
): {alias: string; segments: readonly string[]} {
  let steps = 0;
  while (segments[steps] === '^') steps++;
  if (steps === 0) return {alias: rootAlias, segments};
  const alias = outerAliases[steps - 1];
  if (alias === undefined) {
    throw new Error(
      'A path refers to a scope around the query that this query does not have: it was built inside ' +
        'the callback of another query, and uses that callback\'s parameter.',
    );
  }
  return {alias, segments: segments.slice(steps)};
}

/**
 * Resolve unresolved property references in an IRExpression tree.
 * Walks the tree and replaces placeholder sourceAlias values with
 * real aliases resolved via pathOptions.
 */
export function resolveExpressionRefs(
  expr: IRExpression,
  refs: PropertyRefMap,
  rootAlias: string,
  resolveTraversal: (fromAlias: string, propertyShapeId: string) => string,
  /** The aliases of the scopes around this one, innermost first: what a path's leading `^`s name. */
  outerAliases: readonly string[] = [],
): IRExpression {
  if (refs.size === 0) return expr;

  const pathOf = (placeholder: string) => {
    const segments = refs.get(placeholder);
    return segments && enterOuterScope(segments, rootAlias, outerAliases);
  };

  const resolve = (e: IRExpression): IRExpression => {
    switch (e.kind) {
      case 'property_expr': {
        const path = pathOf(e.sourceAlias);
        if (!path) return e;
        // Resolve: first N-1 segments are traversals, last is property
        const {segments} = path;
        let currentAlias = path.alias;
        for (let i = 0; i < segments.length - 1; i++) {
          currentAlias = resolveTraversal(currentAlias, segments[i]);
        }
        return {
          kind: 'property_expr',
          sourceAlias: currentAlias,
          property: segments[segments.length - 1],
        };
      }
      case 'alias_expr': {
        const path = pathOf(e.alias);
        if (!path) return e;
        // Resolve all segments as traversals, return alias_expr for the final alias
        let currentAlias = path.alias;
        for (const seg of path.segments) {
          currentAlias = resolveTraversal(currentAlias, seg);
        }
        return {kind: 'alias_expr', alias: currentAlias};
      }
      case 'binary_expr':
        return {
          ...e,
          left: resolve(e.left),
          right: resolve(e.right),
        };
      case 'in_expr':
        return {
          ...e,
          value: resolve(e.value),
          source: {list: e.source.list.map(resolve)},
        };
      case 'function_expr':
        return {...e, args: e.args.map(resolve)};
      case 'aggregate_expr':
        return {...e, args: e.args.map(resolve)};
      case 'logical_expr':
        return {...e, expressions: e.expressions.map(resolve)};
      case 'not_expr':
        return {...e, expression: resolve(e.expression)};
      default:
        return e;
    }
  };

  return resolve(expr);
}

/**
 * Represents an EXISTS quantifier condition over a collection path.
 * Used by .some(), .every(), .none() on QueryShapeSet.
 * Supports .and() / .or() / .not() chaining to compose with other conditions.
 *
 * The desugar/lower pipeline recognizes this via isExistsCondition() and builds
 * IRExistsExpression with proper traversal patterns and aliases.
 */
export class ExistsCondition {
  constructor(
    /** PropertyShapeData IDs forming the path from root to the collection. */
    public readonly pathSegmentIds: readonly string[],
    /**
     * The condition on a member: an expression, or another quantifier on the member's own path
     * (`p.friends.some((f) => f.$type().equals(C))`), lowered as an EXISTS inside this one.
     */
    public readonly predicate: ExpressionNode | ExistsCondition,
    /** Whether the EXISTS is negated (NOT EXISTS). */
    public readonly negated: boolean = false,
    /** Optional chained and/or conditions. */
    private readonly _chain: Array<{op: 'and' | 'or'; condition: ExpressionNode | ExistsCondition}> = [],
    /**
     * The shape the predicate reads its members as: the relation's own shape, or the shape it
     * was cast to (`p.pets.as(Dog).some(…)`), which the wire writes as `pets.as(Dog).some`.
     */
    public readonly memberShapeId?: string,
  ) {}

  /**
   * The negation of the whole condition, chain included. The chain folds left
   * (`((A op B) op C)`), so by De Morgan every part is negated and every `and`/`or` swapped:
   * `not(A and B)` is `not A or not B`, never `(not A) and B`.
   */
  not(): ExistsCondition {
    return new ExistsCondition(
      this.pathSegmentIds,
      this.predicate,
      !this.negated,
      this._chain.map(({op, condition}) => ({op: op === 'and' ? 'or' : 'and', condition: negate(condition)})),
      this.memberShapeId,
    );
  }

  and(other: ConditionInput | ExistsCondition): ExistsCondition {
    return this.chained('and', other);
  }

  or(other: ConditionInput | ExistsCondition): ExistsCondition {
    return this.chained('or', other);
  }

  private chained(op: 'and' | 'or', other: ConditionInput | ExistsCondition): ExistsCondition {
    const condition = isLinkedInstance(other, ExistsCondition) ? other : toExpression(other);
    if (!isLinkedInstance(condition, ExistsCondition)) assertCondition(condition.ir);
    return new ExistsCondition(this.pathSegmentIds, this.predicate, this.negated, [...this._chain, {op, condition}], this.memberShapeId);
  }

  get chain(): ReadonlyArray<{op: 'and' | 'or'; condition: ExpressionNode | ExistsCondition}> {
    return this._chain;
  }
}
brandLinkedClass(ExistsCondition, '@_linked/core', 'ExistsCondition');

/** The negation of a chained condition; a negated expression is unwrapped, so `not().not()` is the condition again. */
function negate(condition: ExpressionNode | ExistsCondition): ExpressionNode | ExistsCondition {
  if (isLinkedInstance(condition, ExpressionNode) && condition.ir.kind === 'not_expr') {
    return new ExpressionNode(condition.ir.expression, condition._refs);
  }
  return condition.not();
}


export function isExistsCondition(value: unknown): value is ExistsCondition {
  return isLinkedInstance(value, ExistsCondition);
}

/** Check if a value is an ExpressionNode. */
export function isExpressionNode(value: unknown): value is ExpressionNode {
  return isLinkedInstance(value, ExpressionNode);
}
