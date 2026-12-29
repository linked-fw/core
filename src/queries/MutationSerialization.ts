/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

/**
 * Lossless JSON (de)serialization for mutations (create / update / delete) — the
 * **IR-free wire codec**. The companion IR side (`decodeNodeData` / `lowerMutationJSON`)
 * lives in `lowerMutationJSON.ts` so this module never pulls the canonical-IR pipeline.
 *
 * The serialization unit is the normalized `NodeDescriptionValue` produced by the
 * IR-free factory base (`MutationQueryFactory.describe()`) — i.e. after `.set()` and
 * after any update-expression callback has been evaluated, but before canonical IR.
 * Property keys are serialized as **labels** (shape-relative, lightweight); decoding
 * resolves them back via the registered shape.
 *
 * Values use the DSL-JSON grammar (documentation/dsl-json.md): a bare scalar is a
 * literal; objects tag the kinds `JSON.stringify` can't represent natively
 * (`{@date}`, `{@value,@type}`, `{@id}`, `{@ctx}`, `{@list}`, `{@add,@remove}`, `{@unset}`); and a
 * computed value is an S-expr array via the shared `DslJsonExpression` codec —
 * so the wire carries no IR.
 */
import type {QueryFeature} from './queryFeatures.js';
import {
  type NodeDescriptionValue,
  type NodeReferenceValue,
  type PropUpdateValue,
  type SetModificationValue,
  type SinglePropertyUpdateValue,
  isSetModificationValue,
} from './QueryFactory.js';
import {getPropertyShape} from '../shapes/nodeShapeData.js';
import {ExpressionNode, isExpressionNode} from '../expressions/ExpressionNode.js';
import type {WherePathJSON} from './QueryBuilderSerialization.js';
import {bareNode, encodeNodeId, targetRefFromJSON, type ContextRefJSON} from './ContextRef.js';
import {PendingQueryContext} from './QueryContext.js';
import {resolveShapeConstructor, getQueryShapeClass} from '../utils/ShapeClass.js';
import type {ShapeConstructor} from '../shapes/Shape.js';
import type {NodeShapeData, PropertyShapeData} from '../shapes/SHACL.js';
import {
  encodeValueExpr,
  decodeValueExpr,
  decodeTypedLiteral,
  type DslJsonValue,
} from './DslJsonExpression.js';
import {isLinkedInstance} from '../utils/linkedError.js';
import {isTypedLiteral, isTypedLiteralJSON, type TypedLiteralJSON} from '../extensions/TypedLiteral.js';

// =============================================================================
// JSON types
// =============================================================================

/**
 * A mutation field value in the DSL-JSON grammar. A bare scalar is a literal; objects
 * tag the non-JSON-native kinds (`@`-sigiled); a computed value is an S-expr array (no IR); a
 * nested-node create is a bare path-keyed object ({@link MutationNodeDataJSON}),
 * disambiguated from the tagged forms by having no reserved value-key.
 */
export type MutationValueJSON =
  | string
  | number
  | boolean
  | null
  | {'@date': string}
  | TypedLiteralJSON
  | {'@id': string}
  | {'@ctx': string}
  | {'@list': MutationValueJSON[]}
  | {'@add'?: MutationValueJSON[]; '@remove'?: (string | ContextRefJSON)[]}
  | {'@unset': true}
  | MutationNodeDataJSON // nested-node create (bare, path-keyed)
  | DslJsonValue; // computed expression (S-expr) / {@path}

/**
 * A node description in **path-keyed** form: `label → value`, plus two reserved
 * keys — `__id` (a fixed/predefined id) and `__shape` (the concrete shape IRI,
 * emitted only when it differs from the shape inferred from context, e.g. a
 * subclass instance under a superclass-typed relation). Whether a nested node is
 * written as a blank node is not on the wire: the lowering decides it from the
 * property's `sh:nodeKind`.
 */
export type MutationNodeDataJSON = {
  [key: string]: MutationValueJSON | undefined;
};

/** Reserved node-data keys (not property labels). */
const NODE_ID_KEY = '__id';
const NODE_SHAPE_KEY = '__shape';

export type CreateMutationJSON = {
  v?: string;
  /** The store transaction the query runs in (DSL-JSON 1.5); absent outside one. */
  txId?: string;
  op: 'create';
  shape: string;
  data: MutationNodeDataJSON;
};

export type UpdateMutationJSON = {
  v?: string;
  /** The store transaction the query runs in (DSL-JSON 1.5); absent outside one. */
  txId?: string;
  op: 'update';
  /** The query extensions it calls; absent when it calls none. */
  requires?: QueryFeature[];
  shape: string;
  mode: 'for' | 'forAll' | 'where';
  /** A node id, or a `{@ctx: name}` context reference resolved at lowering. */
  targetId?: string | ContextRefJSON;
  where?: WherePathJSON;
  data: MutationNodeDataJSON;
};

/**
 * Create-or-replace against a known id.
 *
 * A distinct `op` rather than `op: 'update'` with a new `mode`. An unaware consumer that
 * received `{op: 'update', mode: 'upsert'}` would fall past its `mode === 'for'` and
 * `mode === 'where'` branches into the update-where path with no where clause — an update
 * applied to *every instance of the shape*. A distinct op instead hits `fromJSON`'s
 * existing `default:` and throws "Unknown query op": loud, and safe.
 */
export type UpsertMutationJSON = {
  v?: string;
  /** The store transaction the query runs in (DSL-JSON 1.5); absent outside one. */
  txId?: string;
  op: 'upsert';
  /** The query extensions it calls; absent when it calls none. */
  requires?: QueryFeature[];
  shape: string;
  /** Upsert targets one known id; there is no `forAll`/`where` form. */
  mode: 'for';
  /** A node id, or a `{@ctx: name}` context reference resolved at lowering. */
  targetId?: string | ContextRefJSON;
  data: MutationNodeDataJSON;
};

/** Every delete envelope may carry `txId` (DSL-JSON 1.5): the store transaction it runs in. */
export type DeleteMutationJSON =
  | {
      v?: string;
      txId?: string;
      op: 'delete';
      shape: string;
      mode: 'ids';
      ids: (string | ContextRefJSON)[];
      /**
       * Delete only each id's own description (its triples, blank values and owned subtree) and
       * keep the links other nodes hold to it. Absent = a plain delete. Only on `mode: 'ids'`.
       */
      keepIncoming?: boolean;
    }
  | {
      v?: string;
      txId?: string;
      op: 'delete';
      /**
       * A shapeless delete (`Shape.delete(ids)`, DSL-JSON 1.3): no `shape`. Every triple of each
       * id and every link to it, in the graphs the receiving store routes. `keepIncoming` keeps
       * the links. A reader before 1.3 refuses it (it has no shape).
       */
      mode: 'shapeless';
      ids: (string | ContextRefJSON)[];
      keepIncoming?: boolean;
    }
  | {v?: string; txId?: string; op: 'delete'; shape: string; mode: 'all'}
  | {v?: string; txId?: string; op: 'delete'; shape: string; requires?: QueryFeature[];
      mode: 'where'; where: WherePathJSON};

/** How a receiver decodes inbound mutation DSL-JSON (`fromJSON`, `lowerMutationJSON`). */
export type InboundMutationOptions = {
  /**
   * Refuse a delete that carries `keepIncoming: true`. The flag is serialisable so a trusted
   * service can send it, but it leaves links to a deleted node in place: a receiver that takes
   * mutations from clients sets this and accepts the flag only from trusted service callers.
   */
  refuseKeepIncoming?: boolean;
};

/**
 * The `keepIncoming` flag of a delete's DSL-JSON: absent or `false` → false; anything else but
 * `true` is refused, and `true` too when the receiver refuses it (`refuseKeepIncoming`).
 */
export function readKeepIncoming(json: DeleteMutationJSON, options?: InboundMutationOptions): boolean {
  const flag = (json as {keepIncoming?: unknown}).keepIncoming;
  if (flag === undefined || flag === false) return false;
  if (flag !== true) throw new Error('delete DSL-JSON: "keepIncoming" must be a boolean.');
  if (options?.refuseKeepIncoming) {
    throw new Error(
      'delete DSL-JSON: "keepIncoming" is refused by this receiver; it is accepted only from ' +
        'trusted service callers.',
    );
  }
  return true;
}

/** The member that names the nodes of an update or delete, by mode; none for all instances. */
const TARGET_OF_MODE = {
  update: {for: 'targetId', forAll: undefined, where: 'where'},
  upsert: {for: 'targetId'},
  delete: {ids: 'ids', shapeless: 'ids', all: undefined, where: 'where'},
} as const;

/** What the envelope of a write can hold. `subjects` is refused with a message of its own ({@link assertMutationTarget}). */
const MUTATION_MEMBERS: ReadonlySet<string> = new Set([
  'v', 'txId', 'op', 'requires', 'shape', 'mode', 'targetId', 'ids', 'where', 'data', 'keepIncoming', 'subjects',
]);

/**
 * Refuses an envelope of another operation than its reader makes (an update read as a delete would
 * delete what it matches), and one with a member no reader knows: dropped, a misspelled filter
 * leaves a write to every instance.
 */
export function assertMutationOp(json: MutationJSON, ...ops: MutationJSON['op'][]): void {
  if (!ops.includes(json.op)) {
    throw new Error(`DSL-JSON with op ${JSON.stringify(json.op)} cannot be read as: ${ops.join(', ')}.`);
  }
  for (const [member, value] of Object.entries(json)) {
    if (value !== undefined && !MUTATION_MEMBERS.has(member)) {
      throw new Error(`${json.op} DSL-JSON: core does not know the member ${JSON.stringify(member)}.`);
    }
  }
}

/**
 * Refuses an update, upsert or delete whose mode is unknown, lacks its target, or stands beside a
 * target or filter it does not use. Read by its mode alone, such an envelope would write to more
 * nodes than it says: `{mode: 'all', where: …}` would delete every instance. A `null` counts as given: it
 * can be a filter that got lost.
 */
export function assertMutationTarget(json: UpdateMutationJSON | UpsertMutationJSON | DeleteMutationJSON): void {
  const modes: Record<string, string | undefined> = TARGET_OF_MODE[json.op];
  if (typeof json.mode !== 'string' || !Object.hasOwn(modes, json.mode)) {
    throw new Error(`${json.op} mode ${JSON.stringify(json.mode)} is invalid: it is one of ${Object.keys(modes).join(', ')}.`);
  }
  const given = json as {targetId?: unknown; ids?: unknown; where?: unknown; subjects?: unknown};
  if (given.subjects !== undefined) {
    throw new Error(
      `${json.op} DSL-JSON: "subjects" is for a read. Name the nodes of this write in ` +
        `${json.op === 'delete' ? '"ids"' : json.op === 'upsert' ? '"targetId"' : '"targetId" (one update for each), or match them in "where"'}.`,
    );
  }
  const own = modes[json.mode];
  if (own && (given[own as keyof typeof given] ?? null) === null) {
    throw new Error(`${json.op} DSL-JSON: mode "${json.mode}" requires "${own}".`);
  }
  for (const member of ['targetId', 'ids', 'where'] as const) {
    if (member !== own && given[member] !== undefined) {
      throw new Error(
        `${json.op} DSL-JSON: mode "${json.mode}" does not use "${member}", and a write that dropped it could ` +
          'reach other nodes than meant.',
      );
    }
  }
}

export type MutationJSON =
  | CreateMutationJSON
  | UpdateMutationJSON
  | UpsertMutationJSON
  | DeleteMutationJSON;

// =============================================================================
// Value codec
// =============================================================================

/** The shape a nested node is expected to have (a property's value shape), if resolvable. */
export function valueShapeOf(prop?: PropertyShapeData): NodeShapeData | undefined {
  const id = (prop as unknown as {valueShape?: {id: string}})?.valueShape?.id;
  return id ? getQueryShapeClass(id)?.shape : undefined;
}

/**
 * Encode a single (non-array, non-setMod) property value. `prop` gives the nested-node shape;
 * `nodeShape` is the shape of the node the value belongs to, where a computed value's paths start.
 */
function encodeSingleValue(
  value: SinglePropertyUpdateValue,
  prop?: PropertyShapeData,
  nodeShape?: NodeShapeData,
): MutationValueJSON {
  if (value === undefined) return {'@unset': true};
  if (isExpressionNode(value)) {
    // A computed value is an S-expr (or {@path}) via the shared codec — no IR.
    return encodeValueExpr(value.ir, value._refs, requireShapeForExpr(nodeShape)) as MutationValueJSON;
  }
  if (value instanceof Date) return {'@date': value.toISOString()};
  if (isTypedLiteral(value)) return value.toJSON();
  if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return value;
  }
  if (value && typeof value === 'object') {
    // Query-context reference — carry the name, resolve at lowering (checked
    // before the generic `.id` branch since a PendingQueryContext has an `.id` getter).
    if (isLinkedInstance(value, PendingQueryContext)) {
      return {'@ctx': value.contextName};
    }
    if ('fields' in value) {
      // Nested-node create — bare path-keyed; expected shape = the relation's value shape.
      return encodeNodeData(value as NodeDescriptionValue, valueShapeOf(prop));
    }
    if ('id' in value) return {'@id': (value as NodeReferenceValue).id};
  }
  throw new Error(`Cannot serialize mutation value: ${JSON.stringify(value)}`);
}

/** Encode any property value, including arrays and set modifications. */
export function encodeValue(
  value: PropUpdateValue,
  prop?: PropertyShapeData,
  nodeShape?: NodeShapeData,
): MutationValueJSON {
  if (value === undefined) return {'@unset': true};
  if (Array.isArray(value)) {
    return {'@list': value.map((v) => encodeSingleValue(v, prop, nodeShape))};
  }
  // A query context without a value has none of these keys.
  if (!isLinkedInstance(value, PendingQueryContext) && isSetModificationValue(value)) {
    const mod = value as SetModificationValue;
    const json: {'@add'?: MutationValueJSON[]; '@remove'?: (string | ContextRefJSON)[]} = {};
    if (mod.$add) json['@add'] = mod.$add.map((v) => encodeValue(v as PropUpdateValue, prop, nodeShape));
    if (mod.$remove) json['@remove'] = mod.$remove.map(encodeNodeId);
    return json;
  }
  return encodeSingleValue(value as SinglePropertyUpdateValue, prop, nodeShape);
}

/**
 * Encode a normalized node description to path-keyed form. `expectedShape` is the
 * shape inferable from context (the envelope, or the parent relation's value shape);
 * `__shape` is emitted only when the concrete shape differs (a subclass instance).
 */
export function encodeNodeData(
  desc: NodeDescriptionValue,
  expectedShape?: NodeShapeData,
): MutationNodeDataJSON {
  const json: MutationNodeDataJSON = {};
  if (desc.__id) json[NODE_ID_KEY] = desc.__id;
  if (!expectedShape || desc.shape.id !== expectedShape.id) {
    json[NODE_SHAPE_KEY] = desc.shape.id;
  }
  for (const f of desc.fields) {
    json[f.prop.label] = encodeValue(f.val, f.prop, desc.shape);
  }
  return json;
}

// =============================================================================
// JSON → raw UpdatePartial (for builder rehydration / fromJSON)
// =============================================================================

// Bound the DSL-JSON decode recursion (rehydration path) against a deeply-nested
// payload exhausting the stack. Mirrors the cap in lowerMutationJSON.
const MAX_DECODE_DEPTH = 128;
let _decodeDepth = 0;

/**
 * Decode a DSL-JSON value back to a raw DSL value (the form `.set()` accepts).
 * `currentShape` resolves computed `{@path}`/S-expr; `prop` gives a nested node's shape.
 * Depth-guarded wrapper around {@link decodeValueToRawInner}.
 */
function decodeValueToRaw(
  json: MutationValueJSON,
  currentShape: NodeShapeData | undefined,
  prop?: PropertyShapeData,
): unknown {
  if (++_decodeDepth > MAX_DECODE_DEPTH) {
    _decodeDepth = 0;
    throw new Error('DSL-JSON value nested too deeply');
  }
  try {
    return decodeValueToRawInner(json, currentShape, prop);
  } finally {
    _decodeDepth--;
  }
}

function decodeValueToRawInner(
  json: MutationValueJSON,
  currentShape: NodeShapeData | undefined,
  prop?: PropertyShapeData,
): unknown {
  // S-expr computed value
  if (Array.isArray(json)) {
    if (typeof json[0] !== 'string') throw new Error('Several values are written `{"@list": […]}`: an array is an operator and its operands.');
    const {ir, refs} = decodeValueExpr(json as DslJsonValue, requireShapeForExpr(currentShape));
    return new ExpressionNode(ir, refs);
  }
  if (json === null) return null;
  if (typeof json !== 'object') return json; // bare scalar literal
  const o = json as Record<string, unknown>;
  if ('@unset' in o) return undefined;
  if ('@date' in o) return new Date(o['@date'] as string);
  if (isTypedLiteralJSON(o)) return decodeTypedLiteral(o);
  // Rehydration path: preserve the live reference so it re-serializes as a
  // `{@ctx}` marker and resolves at the rebuilt builder's own lowering.
  if ('@ctx' in o && !('@path' in o)) return new PendingQueryContext(bareNode(o, '@ctx'));
  if ('@id' in o && !('@path' in o)) return {id: bareNode(o, '@id')};
  if ('@list' in o) {
    return (o['@list'] as MutationValueJSON[]).map((i) => decodeListedValue(i, '@list', currentShape, prop));
  }
  if ('@add' in o || '@remove' in o) {
    // Raw DSL set-modifications use `@add`/`@remove` on the wire.
    const mod: {add?: unknown[]; remove?: NodeReferenceValue[]} = {};
    if (o['@add']) mod.add = (o['@add'] as MutationValueJSON[]).map((i) => decodeListedValue(i, '@add', currentShape, prop));
    if (o['@remove']) mod.remove = (o['@remove'] as (string | ContextRefJSON)[]).map(targetRefFromJSON);
    return mod;
  }
  // A path used as a value: `{@path}`, or one of a known node (`{@ctx, @path}`, `{@id, @path}`).
  if ('@path' in o) {
    const {ir, refs} = decodeValueExpr(json as DslJsonValue, requireShapeForExpr(currentShape));
    return new ExpressionNode(ir, refs);
  }
  // Otherwise: a bare path-keyed nested-node create.
  return decodeNestedNodeDataToRaw(o as MutationNodeDataJSON, valueShapeOf(prop) ?? currentShape);
}

/** One of several values: a write computes a property's value as a whole only. */
function decodeListedValue(
  json: MutationValueJSON, list: '@list' | '@add', shape: NodeShapeData | undefined, prop: PropertyShapeData | undefined,
): unknown {
  const value = decodeValueToRaw(json, shape, prop);
  if (isLinkedInstance(value, ExpressionNode)) {
    throw new Error(`${JSON.stringify(json)} cannot be in "${list}": a computed value, or a property of the node or of a query context, can only be the whole value of a property.`);
  }
  return value;
}

/**
 * Decode a nested node and, when it names its concrete shape (`__shape`), carry that
 * shape as the reserved `shape` key `.set()` accepts on a nested value. Without it the
 * builders validate and lower the value against the property's declared value shape —
 * or none, for a polymorphic slot like `PropertyShape.path` — and reject the fields
 * only the concrete shape has.
 */
/**
 * The class for a node's `__shape`. Either registry — a project-authored shape exists only
 * as metadata. Throws like `lowerMutationJSON` does, so both decode paths reject an
 * unregistered shape instead of one of them silently validating against another.
 */
function requireNodeShapeClass(shapeId: string): ShapeConstructor {
  const shapeClass = resolveShapeConstructor(shapeId);
  if (!shapeClass) {
    throw new Error(
      `Shape '${shapeId}' is not registered. The receiving side must have the shape registered to decode mutation DSL-JSON.`,
    );
  }
  return shapeClass;
}

function decodeNestedNodeDataToRaw(
  json: MutationNodeDataJSON,
  shape: NodeShapeData | undefined,
): Record<string, unknown> {
  const obj = decodeNodeDataToRaw(json, shape);
  const shapeId = json[NODE_SHAPE_KEY];
  if (typeof shapeId === 'string') obj.shape = requireNodeShapeClass(shapeId);
  return obj;
}

function requireShapeForExpr(shape: NodeShapeData | undefined): NodeShapeData {
  if (!shape) {
    throw new Error('A shape is required to encode or decode a computed mutation value');
  }
  return shape;
}

/**
 * Decode path-keyed node data into a raw object the mutation builders' `.set()` accepts.
 * `__id` becomes `id`; `__shape` (if present) overrides the inferred `shape`. Mirrors
 * {@link encodeNodeData}.
 */
export function decodeNodeDataToRaw(
  json: MutationNodeDataJSON,
  shape?: NodeShapeData,
): Record<string, unknown> {
  const nodeShape =
    typeof json[NODE_SHAPE_KEY] === 'string'
      ? requireNodeShapeClass(json[NODE_SHAPE_KEY] as string).shape
      : shape;
  const obj: Record<string, unknown> = {};
  if (json[NODE_ID_KEY] !== undefined) obj.id = bareNode({'@id': json[NODE_ID_KEY]}, '@id');
  for (const [key, val] of Object.entries(json)) {
    if (key === NODE_ID_KEY || key === NODE_SHAPE_KEY || val === undefined) continue;
    // Skip prototype-polluting keys from untrusted DSL-JSON input.
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    const prop = nodeShape ? getPropertyShape(nodeShape, key) : undefined;
    obj[key] = decodeValueToRaw(val as MutationValueJSON, nodeShape, prop);
  }
  return obj;
}
