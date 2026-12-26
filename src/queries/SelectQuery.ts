import {Shape, createShapeTarget, type ShapeConstructor} from '../shapes/Shape.js';
import {getPropertyShapes, getUniquePropertyShapes, matchPropertyShape, nodeTypePropertyShape} from '../shapes/nodeShapeData.js';
import type {NodeShapeData, PropertyShapeData} from '../shapes/SHACL.js';
import type {RawSelectInput} from './IRDesugar.js';
import {ShapeSet} from '../collections/ShapeSet.js';
import {shacl} from '../ontologies/shacl.js';
import {CoreSet} from '../collections/CoreSet.js';
import {
  getPropertyShapeByLabel,
  resolveShapeConstructor,
} from '../utils/ShapeClass.js';

import {NodeReferenceValue,type Prettify,type ShapeReferenceValue} from './QueryFactory.js';
import {xsd} from '../ontologies/xsd.js';
import type {IRSelectQuery} from './IntermediateRepresentation.js';
import type {QueryFeature} from './queryFeatures.js';
import {closeCondition, closeExpression, currentParameter, inScopeOf, rootOfPath, SCOPE_ROOT, shiftOuterPaths, traceFrom, writtenHere} from './queryScopes.js';
import {createProxiedPathBuilder} from './ProxiedPathBuilder.js';
import {contextNameOf, FieldSet} from './FieldSet.js';
import {PropertyPath} from './PropertyPath.js';
import type {QueryBuilder, QueryBuilderJSON} from './QueryBuilder.js';
import {assertCondition} from '../expressions/assertCondition.js';
import {AggregateExpression, ExpressionNode, type ConditionInput, type ValueExpression, ExistsCondition, isExpressionNode, isExistsCondition, tracedPropertyExpression, tracedAliasExpression} from '../expressions/ExpressionNode.js';
import {TO_EXPRESSION} from '../expressions/toExpression.js';
import {PendingQueryContext} from './QueryContext.js';
import type {
  AggregateMethods,
  BaseExpressionMethods,
  BooleanExpressionMethods,
  DateExpressionMethods,
  NumericExpressionMethods,
  StringExpressionMethods,
} from '../expressions/ExpressionMethods.js';
import {unresolvedValueShapeError} from '../utils/unresolvedShape.js';
import {resolveRelationShape} from '../shapes/relationShape.js';
import {brandLinkedClass, isLinkedInstance} from '../utils/linkedError.js';
import {containsAggregate} from './irExpressions.js';
import type {TypedLiteral} from '../extensions/TypedLiteral.js';
import {extensionDatatype, type ExtensionDatatype, type ExtensionMethods} from '../extensions/queryExtensions.js';

/**
 * String keys the query-shape proxy must let through *without* treating them as
 * a property access — promise-awaiting (`then`), React (`$$typeof`), and common
 * serializer/object-protocol probes. Everything else that isn't a decorated
 * property is a genuine misuse and throws. (Symbol keys always pass through.)
 */
const INTEROP_PASSTHROUGH_KEYS = new Set<string>([
  'then',
  '$$typeof',
  'toJSON',
  'toString',
  'valueOf',
  'constructor',
  'asymmetricMatch', // jest matchers probe this
  'nodeType', // some DOM/serializer probes
]);

/**
 * The query methods a list property (`list: true`) refuses: it is read as a whole, as its members
 * in order, so it offers no operation over its members (nor any other undecorated key, such as
 * `.min()` or `.size()`). Tests of the list node itself (`isDefined()`, `isIri()`, …) and the
 * head cell's own properties (`.first`) are allowed.
 */
const LIST_REFUSED_METHODS = new Set<string>([
  'equals',
  'oneOf',
  'notOneOf',
  'countDistinct',
  'select',
  'selectAll',
  'where',
  'as',
  'preloadFor',
]);

/** Why a query cannot use the method `key` on the list property `property`. */
const listOperationError = (property: PropertyShapeData, key: string): Error =>
  new Error(
    `The list property "${property.label}" is read as a whole (its members, in order): a query ` +
      `cannot use .${key}() on it. Select the list, and work with its members in the result.`,
  );

/**
 * The closed, read-only select query a dataset receives (implemented by
 * `SelectBuilder`). It exposes the wire form (`toJSON`), the routing key
 * (`shape`), and the read-only lowering hook (`toRawInput`) — but none of the
 * fluent mutators, so a store cannot keep building on it. The IR algebra is
 * `IRSelectQuery`, produced on demand by `lower(query)`.
 */
export interface SelectQuery {
  readonly __queryKind: 'select';
  /** The store transaction this query runs in (`LinkedStorage.begin()`); absent outside one. */
  readonly txId?: string;
  readonly shape: NodeShapeData;
  toJSON(): QueryBuilderJSON;
  toRawInput(): RawSelectInput;
  /**
   * The features beyond the baseline this select uses (grouping, min/max): what a dataset must
   * declare in `IDataset.supports` to be sent it. Optional for selects built by an older core.
   */
  requiredFeatures?(): QueryFeature[];
}

/**
 * ###################################
 * #### TYPES FOR QUERY BUILDING  ####
 * ###################################
 */
export type JSPrimitive = JSNonNullPrimitive | null | undefined;
export type JSNonNullPrimitive = string | number | boolean | Date | TypedLiteral;

/**
 * What a comparison on a primitive-valued query property accepts.
 *
 * `NodeReferenceValue` belongs here because an object property may be DECLARED
 * with a primitive accessor type — `@objectProperty({path: …}) get project():
 * string` returns the referenced node's IRI — which projects to a
 * `QueryPrimitive<string>`, not a `QueryShape`. The documented way to match such
 * a property is still by reference (`.equals({id})`), and the lowering has always
 * supported it: `toIRExpression` turns `{id}` into a `reference_expr`, so the
 * comparison renders as `<iri>` rather than a string literal.
 */
export type ComparisonValue =
  | JSPrimitive
  | QueryBuilderObject
  | NodeReferenceValue;

const isSameRef = (
  a?: NodeReferenceValue,
  b?: NodeReferenceValue,
): boolean => !!a && !!b && a.id === b.id;

export type SingleResult<ResultType> =
  ResultType extends Array<infer R>
    ? R
    : ResultType extends Set<infer R>
      ? R
      : ResultType;

/**
 * All the possible types that a regular get/set method of a Shape can return
 */
export type AccessorReturnValue =
  | Shape
  | ShapeSet
  | JSPrimitive
  | NodeReferenceValue;

/** What the callback of a condition answers: a condition, or the path of a boolean property (see `assertCondition`). */
export type ConditionResult = ExpressionNode | ExistsCondition | Exclude<ConditionInput, boolean | PendingQueryContext>;

export type WhereClause<S extends Shape | AccessorReturnValue> =
  | ExpressionNode
  | ExistsCondition
  | ((s: ToQueryBuilderObject<S>) => ConditionResult);

/**
 * The inline `.where()` of a primitive (`p.hobby.where(h => h.equals('Jogging'))`): its callback
 * gets the value itself, which answers `equals` only (`InlineWhereProxy`).
 */
export type InlinePrimitiveWhere =
  | ExpressionNode
  | ExistsCondition
  | ((value: {equals(otherValue: ComparisonValue): ExpressionNode}) => ExpressionNode | ExistsCondition);

export type QueryBuildFn<T extends Shape, ResponseType> = (
  p: ToQueryBuilderObject<T>,
) => ResponseType;

/**
 * One sort key of a select: a property path, with the inline filter of one of its segments
 * (`p.friends.where(…).hobby`, the filter on segment `whereIndex`), or a computed expression
 * (`p.hobby.strlen()`).
 */
export type SortKey =
  | {path: PropertyPath; where?: WherePath; whereIndex?: number}
  | {expression: ExpressionNode};

export type SortByPath = {
  keys: SortKey[];
  /** Per-key sort direction (parallel to `keys`). */
  directions: ('ASC' | 'DESC')[];
};

/**
 * A property-only query path, used by where/sort proxy tracing.
 */
export type QueryPropertyPath = QueryStep[];

/**
 * A QueryStep is a single step in a query path.
 */
export type QueryStep =
  | PropertyQueryStep
  | SizeStep
  | ShapeReferenceValue;
export type SizeStep = {
  count: QueryPropertyPath;
  label?: string;
};
export type PropertyQueryStep = {
  property: PropertyShapeData;
  where?: WherePath;
};

/**
 * Maps all the return types of get/set methods of a Shape and maps their return types to QueryBuilderObjects
 */
export type QueryShapeProps<
  T extends Shape,
  Source,
  Property extends string | number | symbol = any,
> = {
  [P in keyof T]: ToQueryBuilderObject<T[P], QShape<T, Source, Property>, P>;
};

export type SelectAllQueryResponse<T extends Shape> = Array<
  QueryShapeProps<T, null, ''>[Exclude<
    Extract<
      {
        [K in keyof T]-?: T[K] extends (...args: any[]) => any ? never : K;
      }[keyof T],
      string
    >,
    Extract<keyof Shape, string>
  >]
>;

/**
 * This type states that the ShapeSet has access to the same methods as the shape of all the items in the set
 * (this is enabled with the QueryShapeSet.proxifyShapeSet method)
 * Each value of the shape is converted to a QueryBuilderObject
 */
export type QueryShapeSetProps<SourceShapeSet, Shape> = {
  [P in keyof Shape]: ToQueryBuilderObject<Shape[P], SourceShapeSet, P>;
};

/**
 * ShapeSets are converted to QueryShapeSets, but also inherit all the properties of the shape that each item in the set has (with converted result types)
 */
export type QShapeSet<
  ShapeSetType extends Shape,
  Source = null,
  Property extends string | number | symbol = never,
> = QueryShapeSet<ShapeSetType, Source, Property> &
  SharedNodeMethods &
  QueryShapeSetProps<
    QueryShapeSet<ShapeSetType, Source, Property>,
    ShapeSetType
  >;

/**
 * Shapes are converted to QueryShapes, but also inherit all the properties of the shape (with converted result types)
 */
export type QShape<
  T extends Shape,
  Source = any,
  Property extends string | number | symbol = any,
> = QueryShape<T, Source, Property> & SharedNodeMethods & QueryShapeProps<T, Source, Property>;

/** On a relation, unless its shape has a property with the name. */
export interface SharedNodeMethods {
  /** End at the same node as another path of the select: `.as()`, with that path or its name. */
  matches(other: string | QueryBuilderObject): this;
}

export type ToQueryBuilderObject<
  T,
  Source = null,
  Property extends string | number | symbol = '',
> =
  T extends ShapeSet<infer ShapeSetType>
    ? QShapeSet<ShapeSetType, Source, Property>
    : T extends Shape
      ? QShape<T, Source, Property>
      : T extends string | number | Date | boolean
        ? ToQueryPrimitive<T, Source, Property>
        : T extends TypedLiteral
        ? ToQueryExtensionValue<T, Source, Property>
        : // : QueryBuilderObject<T,Source,Property>;
          T extends Array<infer AT>
          ? // An array with node references among its members is a list property's (`list: true`):
            // read as a whole, as its members, `{id}`s and literals alike.
            [Extract<Exclude<AT, Shape>, NodeReferenceValue>] extends [never]
            ? ArrayQueryBuilderObject<AT, Source, Property>
            : QueryList<AT, Source, Property>
          : //added support for get/set methods that return NodeReferenceValue, treating them as plain Shapes
            T extends NodeReferenceValue
            ? QShape<Shape, Source, Property>
            : QueryBuilderObject<T, Source, Property>;

/** The query value of an array of literals (the members of a plain multi-valued property). */
type ArrayQueryBuilderObject<
  AT,
  Source,
  Property extends string | number | symbol,
> = [AT] extends [boolean]
  ? QueryPrimitiveSet<ToQueryPrimitive<boolean, Source, Property>>
  : AT extends Date | string | number | boolean
    ? QueryPrimitiveSet<ToQueryPrimitive<AT, Source, Property>>
    : AT extends TypedLiteral
    ? QueryPrimitiveSet<ToQueryExtensionValue<AT, Source, Property>> & ExtensionAggregateMethods<AT>
    : AT[];

declare const LIST_MEMBERS: unique symbol;

/**
 * The query value of a list property (`list: true`) whose members include node references. A
 * list is read as a whole, as its members in order: it can be selected, and offers no operations
 * on its members (no `.min()`, `.size()`, `.where()` or `.equals()`).
 */
export type QueryList<Member, Source = any, Property extends string | number | symbol = any> = QueryBuilderObject<
  Member[],
  Source,
  Property
> & {readonly [LIST_MEMBERS]: Member};

/**
 * A single-valued literal on a query path, with the expression methods its value type has
 * (`p.name.strlen().gt(3)`, `p.hobby.isDefined()`). The proxy `generatePathValue` wraps every
 * single-valued literal in answers them (`wrapWithExpressionProxy`), so the type states what the
 * runtime does.
 */
export type ToQueryPrimitive<
  T extends string | number | Date | boolean,
  Source,
  Property extends string | number | symbol = '',
> = T extends string
  ? QueryPrimitive<string, Source, Property> & StringExpressionMethods & SharedValueMethod<QueryPrimitive<string, Source, Property>> & AggregateMethods<string>
  : T extends number
    ? QueryPrimitive<number, Source, Property> & NumericExpressionMethods & SharedValueMethod<QueryPrimitive<number, Source, Property>> & AggregateMethods<number>
    : T extends Date
      ? QueryPrimitive<Date, Source, Property> & DateExpressionMethods & SharedValueMethod<QueryPrimitive<Date, Source, Property>> & AggregateMethods<Date>
      : T extends boolean
        ? QueryPrimitive<boolean, Source, Property> & BooleanExpressionMethods & SharedValueMethod<QueryPrimitive<boolean, Source, Property>> & Pick<AggregateMethods<boolean>, 'countDistinct'>
        : never & {__error: 'ToQueryPrimitive: no matching primitive type'};

/** On a literal: ending at the same value as another path of the select. Text is a pattern (`REGEX`). */
export interface SharedValueMethod<Self> {
  /** End at the same value as another path of the select, named with `.as()`. */
  matches(path: QueryBuilderObject): Self;
}

/**
 * A property whose datatype a query extension gives a value (`Geo`), with the methods the extension
 * declares for it (`LinkedExtensions`). A datatype without one is a plain comparable literal.
 */
export type ToQueryExtensionValue<
  T extends TypedLiteral,
  Source,
  Property extends string | number | symbol = '',
> = QueryPrimitive<T, Source, Property> & BaseExpressionMethods & SharedValueMethod<QueryPrimitive<T, Source, Property>> &
  ([ExtensionMethods<T>] extends [never] ? unknown : ExtensionMethods<T>);

/** The methods of an extension's value type that aggregate: what a multi-valued path answers. */
type ExtensionAggregateMethods<T> = {
  [K in keyof ExtensionMethods<T> as ExtensionMethods<T>[K] extends () => AggregateExpression<any> ? K : never]: ExtensionMethods<T>[K];
};

export type WhereExpressionPath = {
  expressionNode: ExpressionNode;
};

export type WhereExistsPath = {
  existsCondition: ExistsCondition;
};

export type WherePath = WhereExpressionPath | WhereExistsPath;

/**
 * An argument can be a direct reference to a node, a js primitive (boolean,number), a path to resolve (like from a query context variables)
 * Or a wherePath in the case of some() or every() (e.g. x.where(x.friends.some(f => f.age > 18) -> the argument is a wherePath)
 */
export type QueryComponentLike<ShapeType extends Shape, CompQueryResult> = {
  query:
    | QueryBuilder<ShapeType>
    | FieldSet
    | Record<string, QueryBuilder<ShapeType>>;
  fields?: FieldSet;
};

/**
 * Interface that linked components (e.g. from `@_linked/react`'s `linkedComponent()`)
 * must satisfy to participate in preloadFor.
 *
 * Components expose their data requirements as a QueryBuilder,
 * and optionally a FieldSet for declarative field access.
 */
export interface LinkedComponentInterface<S extends Shape = Shape, R = any> {
  /** The component's data query (QueryBuilder template, not executed). */
  query: QueryBuilder<S, any, R>;
  /** The component's field requirements as a FieldSet. */
  fields?: FieldSet;
}

/**
 * ###################################
 * ####    QUERY RESULT TYPES     ####
 * ###################################
 */

export type QResult<ShapeType extends Shape = Shape, Object = {}> = Object & {
  id: string;
  // shape?: ShapeType;
};

/**
 * MAIN ENTRY to convert the response of a query into a result object
 */
export type QueryResponseToResultType<
  T,
  QShapeType extends Shape = Shape,
  HasName = false,
> = T extends QueryBuilderObject
  ? GetQueryObjectResultType<T, {}, false, HasName>
  : T extends FieldSet<infer Response, infer Source>
    ? GetNestedQueryResultType<Response, Source, HasName>
    : T extends Array<infer Type>
      ? UnionToIntersection<QueryResponseToResultType<Type>>
      : T extends AggregateExpression<infer V>
        ? V
        : T extends ValueExpression<infer V>
        ? V
        : T extends ExpressionNode
        ? boolean
        : T extends Object
          ? QResult<QShapeType, Prettify<ObjectToPlainResult<T>>>
          : never & {__error: 'QueryResponseToResultType: unmatched query response type'};

/**
 * Turns a QueryBuilderObject into a plain JS object
 * @param QV the query value type
 * @param SubProperties to add extra properties into the result object (used to merge arrays into objects for example)
 * @param SourceOverwrite if the source of the query value should be overwritten
 */
export type GetQueryObjectResultType<
  QV,
  SubProperties = {},
  PrimitiveArray = false,
  HasName = false,
> =
  //note: count needs to be above primitive
  QV extends SetSize<infer Source>
    ? SetSizeToQueryResult<Source, HasName>
    : QV extends QueryList<infer Member, infer Source, infer Property>
    ? CreateQResult<Source, Member[], Property, {}, HasName>
    : QV extends QueryPrimitive<infer Primitive, infer Source, infer Property>
      ? CreateQResult<
          Source,
          PrimitiveArray extends true ? Primitive[] : Primitive,
          Property,
          {},
          HasName
        >
      : QV extends QueryShape<infer ShapeType, infer Source, infer Property>
        ? CreateQResult<Source, ShapeType, Property, SubProperties, HasName>
        : QV extends BoundComponent<infer Source, infer CompQueryResult>
          ? GetQueryObjectResultType<
              Source,
              SubProperties & QueryResponseToResultType<CompQueryResult>,
              PrimitiveArray,
              HasName
            >
          : QV extends QueryShapeSet<
              infer ShapeType,
              infer Source,
              infer Property
            >
            ? CreateShapeSetQResult<
                ShapeType,
                Source,
                Property,
                SubProperties,
                HasName
              >
            : QV extends QueryPrimitiveSet<
                  infer QPrim extends QueryPrimitive<any>
                >
              ? GetQueryObjectResultType<QPrim, {}, true, HasName>
              : QV extends Array<infer Type>
                ? UnionToIntersection<QueryResponseToResultType<Type>>
                : QV extends QueryPrimitive<boolean, any, any>
                  ? 'bool'
                  : never & {__error: 'GetQueryObjectResultType: unmatched query value type'};

export type SetSizeToQueryResult<Source, HasName = false> =
  Source extends QueryShapeSet<
    infer ShapeType,
    infer ParentSource,
    infer SourceProperty
  >
    ? HasName extends false
      ? //when we count something and we already know what the name of the variable of the resulting number is, then we return a number
        //But if we count a shapeset and its NOT in a custom object where a key (name) is already known, then we return a QResult
        //This QResult will be the same as it would be if there was no .count() statement. Except now it returns a number (hence we send number as value type)
        CreateQResult<ParentSource, number, SourceProperty>
      : number
    : number;

/**
 * If the source is an object (it extends shape)
 * then the result is a plain JS Object, with Property as its key, with type Value
 */
export type CreateQResult<
  Source,
  Value = undefined,
  Property extends string | number | symbol = '',
  SubProperties = {},
  HasName = false,
> =
  Source extends QueryShape<
    infer SourceShapeType,
    infer ParentSource,
    infer SourceProperty
  >
    ? //if the parent source is null, that means this is the final source-node in the query
      ParentSource extends null
      ? HasName extends true
        ? Value
        : //TODO: this must be simplified and rewritten
          // it is likely the most complex part of the type system currently
          // It turns out that sub-.select() on a QueryShapeSet ends up here with Value being null, and sub properties need to be added to the QResult itself
          // Whilst sub-.select() on a single QueryShape ends up here with Value being defined, in which case the SubProperties need to be included in the inner QResult
          Value extends null
          ? //hence we create a single QResult, but do not use CreateQResult (which will keep creating nested QResults)
            QResult<
              SourceShapeType,
              {
                //we pass Value and Value but not Property, so that when the value is a Shape or ShapeSet, there is recursion
                //but for all other cases (like string, number, boolean) the value is just passed through
                [P in Property]: CreateQResult<Value, Value>;
              } & SubProperties
            >
          : //hence we create a single QResult, but do not use CreateQResult (which will keep creating nested QResults)
            QResult<
              SourceShapeType,
              {
                //we pass Value and Value but not Property, so that when the value is a Shape or ShapeSet, there is recursion
                //but for all other cases (like string, number, boolean) the value is just passed through
                [P in Property]: CreateQResult<Value, Value, '', SubProperties>;
              }
            >
      : CreateQResult<
          ParentSource,
          QResult<
            SourceShapeType,
            {
              //we pass Value and Value but not Property, so that when the value is a Shape or ShapeSet, there is recursion
              //but for all other cases (like string, number, boolean) the value is just passed through
              [P in Property]: CreateQResult<Value, Value>;
            } & SubProperties
          >,
          SourceProperty,
          {},
          HasName
        >
    : Source extends QueryShapeSet<
          infer ShapeType,
          infer ParentSource,
          infer SourceProperty
        >
      ? //for a ShapeSet, we make the current result (a QResult) the value of a parent QResult (created with ToQueryResult)
        CreateQResult<
          ParentSource,
          QResult<
            ShapeType,
            {
              //we pass Value and Value but not Property, so that when the value is a Shape or ShapeSet, there is recursion
              //but for all other cases (like string, number, boolean) the value is just passed through
              [P in Property]: CreateQResult<Value, Value, never, SubProperties>;
            }
          >[],
          SourceProperty,
          {},
          HasName
        >
      : //Source is not a QueryShape or QueryShape set (currently sometimes used by end QueryPrimitives) ..
        // this needs to convert to value (amongst other things) for .select({customKeys}) and ObjectToPlainResult
        Value extends Shape
        ? QResult<Value, SubProperties>
        : // : Value extends boolean ? 'boolean' : Value;
          NormaliseBoolean<Value>;

type NormaliseBoolean<T> = [T] extends [boolean] ? boolean : T;

export type CreateShapeSetQResult<
  ShapeType = undefined,
  Source = undefined,
  Property extends string | number | symbol = '',
  SubProperties = {},
  HasName = false,
> =
  Source extends QueryShape<infer SourceShapeType, infer ParentSource>
    ? //if HasName is true and source is a QueryShape, but ITS source (ParentSource) is null
      //then we don't want to create a nested QResult, but instead we ignore this last property and we return an array of QResults of this source
      //This is used by custom object keys with values like: p.friends, which should return an array of QResult<Person> Objects, not a {friends:...} QResult
      //NOTE: this notation check if 2 statements are true: HasName is true, and ParentSource is null
      [HasName, ParentSource] extends [true, null]
      ? CreateQResult<Source, null, never>[]
      : ParentSource extends null
        ? QResult<
            SourceShapeType,
            {[P in Property]: CreateQResult<Source, null, never, SubProperties>[]}
          >
        : //when ParentSource is not null, we need to continue unwinding the source chain
          //Pass the inner ShapeSet items as SubProperties so they stay at the correct nesting level
          CreateQResult<
            Source,
            null,
            never,
            {[P in Property]: (ShapeType extends Shape ? QResult<ShapeType, SubProperties> : QResult<Shape, SubProperties>)[]}
          >
    : Source extends QueryShapeSet<
          infer ShapeType,
          infer ParentSource,
          infer SourceProperty
        >
      ? //for a shapeset source, we make the current result (a QResult) the value of a parent QResult (created with ToQueryResult)
        CreateQResult<
          ParentSource,
          QResult<
            ShapeType,
            {
              [P in Property]: CreateQResult<ShapeType>[];
            }
          >[],
          SourceProperty,
          {},
          HasName
        >
      : CreateQResult<ShapeType>;

/**
 * Ignores the source and property, and returns the converted value
 */
export type ObjectToPlainResult<T> = {
  //passing true as sourceOverwrite will mean that the original source is ignored and so the converted value will not be wrapped in a QResult
  // [P in keyof T]: QueryResponseToResultType<T[P], null, true>;
  [P in keyof T]: QueryResponseToResultType<T[P], Shape, true>;
};

type GetNestedQueryResultType<Response, Source, HasName = false> =
  //a key names the members of a relation of the row itself: {buddies: p.friends.select(…)} gives {buddies: [{id, …}]}
  [HasName, Source] extends [true, QueryShapeSet<infer Member, QueryShape<any, null, any>, any>]
    ? QResult<Member, QueryResponseToResultType<Response>>[]
  : [HasName, Source] extends [true, QueryShape<infer Node, QueryShape<any, null, any>, any>]
    ? QResult<Node, QueryResponseToResultType<Response>>
  : Source extends QueryBuilderObject
    ? //if the linked query originates from within another query (like with select())
      //then we turn the source into a result. And then pass the selected properties as "SubProperties"
      //regardless of whether the response type is an array or object, it gets converted into a result value object
      GetQueryObjectResultType<Source, QueryResponseToResultType<Response>>
    : //by default: we just convert the response type into a result value object
      QueryResponseToResultType<Response>[];

//https://stackoverflow.com/a/50375286/977206
type UnionToIntersection<U> = (U extends any ? (x: U) => void : never) extends (
  x: infer I,
) => void
  ? I
  : never;


/**
 * ###################################
 * ####  QUERY BUILDING CLASSES   ####
 * ###################################
 */

/** The expression of a query path, made once per path object: an argument is read for its IR and for its refs. */
const tracedPaths = new WeakMap<QueryBuilderObject, ExpressionNode>();

export class QueryBuilderObject<
  OriginalValue = any,
  Source = any,
  Property extends string | number | symbol = any,
> {
  //is null by default to avoid warnings when trying to access wherePath when its undefined
  wherePath?: WherePath = null;
  /** The name the node at the end of this path shares with other selected paths (`.as('x')`). */
  sharedAs?: string = null;
  protected originalValue?: OriginalValue;
  protected source: Source;
  protected prop: Property;

  constructor(
    public property?: PropertyShapeData,
    public subject?: QueryShape<any> | QueryShapeSet<any> | QueryPrimitiveSet,
  ) {}

  /**
   * Create a Query Builder Object based on the requested PropertyShapeData
   */
  static generatePathValue(
    // originalValue: AccessorReturnValue,
    property: PropertyShapeData,
    subject: QueryShape<any> | QueryShapeSet<any> | QueryShape<any>,
  ): QueryBuilderObject {
    let datatype = property.datatype;
    let valueShape = property.valueShape;
    let singleValue = property.maxCount <= 1;
    if (datatype) {
      const extension = extensionDatatype(datatype.id);
      if (extension) {
        const value = () => new QueryPrimitive<TypedLiteral>(undefined, property, subject);
        return singleValue
          ? wrapWithExpressionProxy(value(), extension)
          : wrapSetWithExtension(new QueryPrimitiveSet<QueryPrimitive<TypedLiteral>>([], property, subject, [value()]), extension);
      }
      if (singleValue) {
        if (isSameRef(datatype, xsd.integer)) {
          return wrapWithExpressionProxy(new QueryPrimitive<number>(0, property, subject));
        } else if (isSameRef(datatype, xsd.boolean)) {
          return wrapWithExpressionProxy(new QueryPrimitive<boolean>(false, property, subject));
        } else if (
          isSameRef(datatype, xsd.dateTime) ||
          isSameRef(datatype, xsd.date)
        ) {
          return wrapWithExpressionProxy(new QueryPrimitive<Date>(new Date(), property, subject));
        } else if (isSameRef(datatype, xsd.string)) {
          return wrapWithExpressionProxy(new QueryPrimitive<string>('', property, subject));
        }
      } else {
        //TODO review this, do we need property & subject in both of these? currently yes, but why
        return new QueryPrimitiveSet([''], property, subject, [
          new QueryPrimitive<string>('', property, subject),
        ]);
      }
    }
    if (valueShape) {
      const shapeClass = resolveShapeConstructor(valueShape);
      if(!shapeClass) {
        //TODO: getShapeClassAsync -> which will lazy load the shape class
        // but Im not sure if that's even possible with dynamic import paths, that are only known at runtime
        //UPDATE: we should not need to load shapeclasses. We just need to be able to access shapes.
        // but the problem remains that the ImageObject shape needs to be available, but thats easier, as its data
        throw unresolvedValueShapeError(`Shape class not found for ${valueShape.id}`, property);
      }
      const shapeValue = createShapeTarget(shapeClass);
      if (singleValue) {
        return QueryShape.create(shapeValue, property, subject);
      } else {
        return QueryShapeSet.create(
          new ShapeSet([shapeValue]),
          property,
          subject,
        );
      }
    }

    //no value shape and no data type.
    //Lets look at the node kind
    if (
      isSameRef(property.nodeKind, shacl.Literal) ||
      isSameRef(property.nodeKind, shacl.BlankNodeOrLiteral)
    ) {
      if (singleValue) {
        //default to string if no datatype is set
        return wrapWithExpressionProxy(new QueryPrimitive<string>('', property, subject));
      } else {
        //TODO review this, do we need property & subject in both of these? currently yes, but why
        return new QueryPrimitiveSet([''], property, subject, [
          new QueryPrimitive<string>('', property, subject),
        ]);
      }
    }

    // An object-valued property with no value shape and a non-Literal node kind
    // (e.g. `sh:path` — a raw predicate IRI, or any bare IRI reference). Project
    // it as a generic node reference via the base `Shape`, so the query returns
    // the value's IRI `{id}` — identical to how a *shaped* object property
    // resolves (cf. `sh:targetClass`, registered `shape: Shape`). This lets the
    // DSL read raw IRI predicates back out of a store (SHACL shape catalog etc.).
    //
    // NOTE: a polymorphic value (an `rdf:List` sequence path or a `PathNode`
    // operator) resolves to its *node reference* here, not its structure. Shape
    // sync writes those as blank nodes, so the reference is a blank-node label:
    // valid only within that one result set, never a key to query again. Full
    // structural projection ("if List → members, if PathNode → operands") is the
    // `byShape` polymorphic-projection follow-up — see
    // packages/core/docs/backlog/031-byshape-polymorphic-projection.md.
    // Build a constructor-less generic node-reference target on the base `Shape`
    // (like the `valueShape` branch above, but for the shapeless base). `Shape`'s
    // constructor throws, so we use `createShapeTarget` (Object.create) — the
    // target is only a proxy metadata carrier, never a live instance.
    const genericShape = createShapeTarget(Shape);
    return singleValue
      ? QueryShape.create(genericShape, property, subject)
      : QueryShapeSet.create(new ShapeSet([genericShape]), property, subject);
  }

  getOriginalValue() {
    return this.originalValue;
  }

  /** This path as an expression: what makes it an argument of any expression method. */
  [TO_EXPRESSION](): ExpressionNode {
    let expression = tracedPaths.get(this);
    if (!expression) tracedPaths.set(this, (expression = toExpressionNode(this)));
    return expression;
  }

  getPropertyStep(): QueryStep {
    return {
      property: this.property,
      where: this.wherePath,
    };
  }

  preloadFor<ShapeType extends Shape, CompQueryRes>(
    component: QueryComponentLike<ShapeType, CompQueryRes>,
  ): BoundComponent<this, CompQueryRes> {
    return new BoundComponent<this, CompQueryRes>(component, this);
  }

  /**
   * Pagination is applied to a nested *select*, not to a bare traversal — use
   * `p.friends.select(f => f.name).limit(n)`. Calling `.limit()` directly on a
   * traversal would silently do nothing, so we fail loudly instead.
   * (Top-level result pagination lives on the outer query builder.)
   */
  limit(lim: number): never {
    throw new Error(
      `.limit(${lim}) is not supported directly on a traversal — use ` +
      '.select(...).limit(n) on the nested collection (single-subject queries only).',
    );
  }

  /**
   * Returns the path of properties that were requested to reach this value
   */
  getPropertyPath(currentPath?: QueryPropertyPath): QueryPropertyPath {
    let path: QueryPropertyPath = currentPath || [];
    //add the step of this object to the beginning of the path (so that the next parent will always before the current item)
    if (this.property || this.wherePath) {
      path.unshift(this.getPropertyStep());
    }
    if (this.subject) {
      return this.subject.getPropertyPath(path);
    }
    //when query context is used as the first step, then the first step is just a pointer to the subject it represents
    if ((this.originalValue as Shape)?.__queryContextId) {
      path.unshift(convertQueryContext(this as any as QueryShape));
    }
    return path;
  }
}
brandLinkedClass(QueryBuilderObject, '@_linked/core', 'QueryBuilderObject');


export class BoundComponent<
  Source extends QueryBuilderObject,
  CompQueryResult = any,
> extends QueryBuilderObject {
  constructor(
    public originalValue: QueryComponentLike<any, CompQueryResult>,
    public source: Source,
  ) {
    super(null, null);
  }

}

/**
 * Converts query context to a ShapeReferenceValue
 */
const convertQueryContext = (shape: QueryShape): ShapeReferenceValue => {
  return {
    id: (shape.originalValue as Shape).__queryContextId,
    shape: {
      id: shape.originalValue.nodeShape.id,
    },
  } as ShapeReferenceValue;
};

/** The condition a callback answers; the path of a boolean property is one. */
const conditionFrom = (result: unknown, otherwise: string): ExpressionNode | ExistsCondition => {
  if (isExistsCondition(result)) return result;
  const isPath = isLinkedInstance(result, QueryBuilderObject);
  if (!isPath && !isExpressionNode(result)) throw new Error(otherwise);
  const condition = isPath ? toExpressionNode(result as QueryBuilderObject) : (result as ExpressionNode);
  assertCondition(condition.ir);
  return condition;
};

export const processWhereClause = (
  validation: WhereClause<any>,
  shape?,
): WherePath => {
  if (validation instanceof Function) {
    if (!shape) {
      throw new Error('Cannot process where clause without shape');
    }
    const proxy = createProxiedPathBuilder(shape);
    return inScopeOf(proxy, (): WherePath => {
      const condition = closeCondition(conditionFrom(validation(proxy), 'WHERE callback must return ExpressionNode or ExistsCondition'));
      return isExistsCondition(condition) ? {existsCondition: condition} : {expressionNode: condition};
    });
  } else if (isExpressionNode(validation)) {
    return {expressionNode: validation};
  } else if (isExistsCondition(validation)) {
    return {existsCondition: validation};
  } else {
    throw new Error('WHERE clause must be ExpressionNode, ExistsCondition, or a callback');
  }
};

/**
 * A builder's whole filter: the condition it was restored with (from JSON) and every `.where()`
 * added since, all of which must hold. Undefined when it has none.
 */
export const processWhereClauses = (
  restored: WherePath | undefined,
  clauses: readonly WhereClause<any>[] | undefined,
  shape: ShapeConstructor<any>,
): WherePath | undefined =>
  (clauses ?? []).reduce<WherePath | undefined>((all, clause) => {
    const next = processWhereClause(clause, shape);
    if (!all) return next;
    const condition = bothHold(conditionOf(all), conditionOf(next));
    return isExistsCondition(condition) ? {existsCondition: condition} : {expressionNode: condition};
  }, restored);

/**
 * A condition on a member, as the callback that answers it: a condition built beforehand in the
 * callback around it (`const c = p.name.equals('x'); p.friends.some(c)`) reads that one's node.
 */
const inCallback = <C>(condition: C): C =>
  isExpressionNode(condition) || isExistsCondition(condition) ? ((() => condition) as C) : condition;

const conditionOf = (where: WherePath): ExpressionNode | ExistsCondition =>
  'existsCondition' in where ? where.existsCondition : where.expressionNode;

/** `a AND b`. A quantifier takes an expression as a chained condition, not the other way round. */
const bothHold = (a: ExpressionNode | ExistsCondition, b: ExpressionNode | ExistsCondition): ExpressionNode | ExistsCondition =>
  isExistsCondition(a) ? a.and(b) : isExistsCondition(b) ? b.and(a) : a.and(b);

/**
 * Refuse a path with an inline filter (`p.friends.where(…).name`) where only the bare path can be
 * written: a condition, a computed value, a `minus` path. Dropping the filter would read every
 * member.
 */
export function refuseInlineFilter(path: QueryBuilderObject, use: string): void {
  const filter = FieldSet.inlineFilterOf(path);
  if (!filter) return;
  const label = FieldSet.segmentsFromStart(path)[filter.index]?.label;
  throw new Error(
    `The inline filter on "${label}" cannot be used in ${use}: it filters selected fields only. ` +
      `State the filter as a condition, such as \`p.${label}.some((m) => …)\` on a relation.`,
  );
}

// ---------------------------------------------------------------------------
// Expression method proxy for QueryPrimitive
// ---------------------------------------------------------------------------

const EXPRESSION_METHODS = new Set([
  'plus', 'minus', 'times', 'divide', 'abs', 'round', 'ceil', 'floor', 'power',
  'equals', 'eq', 'neq', 'notEquals', 'gt', 'greaterThan', 'gte', 'greaterThanOrEqual',
  'lt', 'lessThan', 'lte', 'lessThanOrEqual', 'oneOf', 'notOneOf',
  'concat', 'contains', 'startsWith', 'endsWith', 'substr', 'before', 'after',
  'replace', 'ucase', 'lcase', 'strlen', 'encodeForUri', 'matches',
  'year', 'month', 'day', 'hours', 'minutes', 'seconds', 'timezone', 'tz',
  'and', 'or', 'not',
  'isDefined', 'isNotDefined', 'defaultTo',
  'lang', 'datatype', 'str', 'iri', 'isIri', 'isLiteral', 'isBlank', 'isNumeric',
  'md5', 'sha256', 'sha512',
  'countDistinct', 'min', 'max',
]);

/**
 * Convert a QueryBuilderObject to a traced ExpressionNode by extracting its
 * property path segments and creating a property expression reference.
 * This is the bridge between the query proxy world and the expression IR world.
 */
export function toExpressionNode(qbo: QueryBuilderObject): ExpressionNode {
  // `.size()` is the count of its path, never the path itself.
  if (isLinkedInstance(qbo, SetSize)) return qbo.countExpression();
  refuseInlineFilter(qbo, 'a condition or a computed value');
  // Check if this is a query context reference. We carry the context *name*
  // (not the resolved id): it serializes as `{@ctx}` and is resolved by `lower()`.
  const contextName = contextNameOf(qbo);
  if (contextName !== undefined) {
    const segments = FieldSet.segmentsFromStart(qbo);
    if (segments.length > 1) {
      const path = segments.map((s) => s.label).join('.');
      throw new Error(
        `\`getQueryContext('${contextName}').${path}\` is a path of ${segments.length} steps, and a query can read ` +
          "a query context's own properties only. Set a context of its own for the node in between.",
      );
    }
    if (segments.length > 0) {
      // Context property access (e.g. getQueryContext('user').name) → context_property_expr
      const ir = {kind: 'context_property_expr' as const, contextName, property: segments[0].id};
      return new ExpressionNode(ir);
    }
    // Context root reference (e.g. getQueryContext('user')) → reference_expr
    const ir = {kind: 'reference_expr' as const, contextName};
    return new ExpressionNode(ir);
  }

  if (isLinkedInstance(qbo, InlineWhereProxy)) return tracedAliasExpression(traceFrom([], qbo));
  const segmentIds = traceFrom(FieldSet.collectPropertySegments(qbo).map((s) => s.id), qbo);
  // No segments: the root itself (the entity).
  return segmentIds.length === 0 ? tracedAliasExpression(segmentIds) : tracedPropertyExpression(segmentIds);
}

/** An operand of an expression method: a query path as the expression it reads (also in the list of `oneOf`), any other value as it is. */
const operand = (value: any): any =>
  Array.isArray(value) ? value.map(operand)
    : isLinkedInstance(value, QueryBuilderObject) ? toExpressionNode(value) : value;

/** `node = value` for a relation (single- or multi-valued) or the subject itself. */
function nodeEquals(
  qbo: QueryBuilderObject,
  otherValue: NodeReferenceValue | QShape<any> | PendingQueryContext,
): ExpressionNode {
  const self = toExpressionNode(qbo);
  // An unresolved query-context reference (`getQueryContext('user')` before it
  // is set) carries no `.id` yet — keep it as a `{@ctx}` ref, resolved at lower.
  if (isLinkedInstance(otherValue, PendingQueryContext)) {
    return self.eq(otherValue as any);
  }
  // Another path of the query, the node of a callback around this one included (`o.owner.equals(p)`).
  if (isLinkedInstance(otherValue, QueryBuilderObject)) return self.eq(toExpressionNode(otherValue) as any);
  //validate the value is formed correctly
  if (!otherValue?.id) {
    throw Error(`Invalid value for .equals(). ${JSON.stringify(otherValue)}`);
  }
  return self.eq(operand(otherValue));
}

/**
 * A wrapper for inline `.where()` on primitives that produces alias-based expressions.
 * When `p.hobby.where(h => h.equals('Jogging'))` is called, `h` should reference
 * the hobby variable itself (alias), not traverse to a sub-property.
 */
class InlineWhereProxy extends QueryBuilderObject {
  /** The value is the root of its callback's scope, not a path of the callback around it. */
  readonly [SCOPE_ROOT] = this;

  constructor(public readonly source: QueryPrimitive<any>) {
    super(source.property, source.subject);
  }

  equals(otherValue: any): ExpressionNode {
    // Empty traversal = "the current alias" — resolved by lowering
    // against the property's own alias scope
    return toExpressionNode(this).eq(operand(otherValue));
  }
}
brandLinkedClass(InlineWhereProxy, '@_linked/core', 'InlineWhereProxy');

/**
 * Wrap a QueryPrimitive in a Proxy that intercepts expression method calls.
 * When an expression method (e.g., `.plus()`, `.gt()`, `.equals()`) is accessed,
 * creates a traced ExpressionNode based on the QueryPrimitive's property path.
 */
function wrapWithExpressionProxy<T>(qp: QueryPrimitive<T>, extension?: ExtensionDatatype): QueryPrimitive<T> {
  return new Proxy(qp, {
    get(target, key, receiver) {
      if (typeof key === 'string' && (EXPRESSION_METHODS.has(key) || isExtensionMethod(extension, key))) {
        const segments = FieldSet.segmentsFromStart(target);
        // Only intercept if we have valid property segments to trace
        if (segments.length > 0) {
          // Use toExpressionNode so a context property as the *self* of an
          // expression (e.g. getQueryContext('user').name.equals(x)) becomes a
          // context_property_expr, not a root-entity property_expr.
          const baseNode = asExtensionExpression(toExpressionNode(target as unknown as QueryBuilderObject), extension);
          return (...args: any[]) => {
            // A path is not a pattern: the two end at the same value.
            if (key === 'matches' && isLinkedInstance(args[0], QueryBuilderObject)) {
              return sharing(target, sharedNameFrom(args[0] as QueryBuilderObject));
            }
            return (baseNode as any)[key](...args.map(operand));
          };
        }
      }
      return Reflect.get(target, key, receiver);
    },
  }) as QueryPrimitive<T>;
}

/** Whether `key` is a method the extension's expression class declares itself, over `ExpressionNode`'s. */
function isExtensionMethod(extension: ExtensionDatatype | undefined, key: string): boolean {
  return !!extension && !(key in ExpressionNode.prototype) && typeof (extension.expression.prototype as any)[key] === 'function';
}

function asExtensionExpression(node: ExpressionNode, extension: ExtensionDatatype | undefined): ExpressionNode {
  return extension ? new extension.expression(node.ir, node._refs) : node;
}

/**
 * A multi-valued path of an extension's value type: it answers the extension's aggregates
 * (`d.shops.location.unionAll()`). Any other method would be a value per member, so it is refused
 * with what to write instead.
 */
function wrapSetWithExtension<Q extends QueryPrimitiveSet<any>>(set: Q, extension: ExtensionDatatype): Q {
  return new Proxy(set, {
    get(target, key, receiver) {
      if (typeof key === 'string' && !(key in target) && isExtensionMethod(extension, key)) {
        if (!extension.aggregateMethods?.includes(key)) {
          return () => {
            throw new Error(
              `.${key}() on '${target.property?.label}' would answer one value per member of a multi-valued path. ` +
                `Call it on each member, in .select((m) => …) or .some((m) => …) of the relation` +
                (extension.aggregateMethods?.length
                  ? `, or combine the values first (${extension.aggregateMethods.map((m) => `.${m}()`).join(', ')}).`
                  : '.'),
            );
          };
        }
        const node = asExtensionExpression(toExpressionNode(target), extension);
        return (...args: any[]) => (node as any)[key](...args);
      }
      return Reflect.get(target, key, receiver);
    },
  });
}

/**
 * Evaluate a sort callback through the proxy and extract a SortByPath.
 * This is a standalone helper that replaces the need for the former SelectQueryFactory.sortBy().
 */
export const evaluateSortCallback = <S extends Shape>(
  shape: ShapeConstructor<S>,
  sortFn: (p: any) => any,
  direction: 'ASC' | 'DESC' = 'ASC',
): SortByPath => {
  const proxy = createProxiedPathBuilder(shape);
  const keys = inScopeOf(proxy, () => {
    const response = sortFn(proxy);
    return (Array.isArray(response) ? response : [response]).map((item) => sortKeyOf(shape.shape, item));
  });
  // The DSL callback carries a single direction for all its keys; per-key directions come
  // from the wire form (deserializeSortByPath).
  return {keys, directions: keys.map(() => direction)};
};

const AGGREGATE_SORT_REFUSAL =
  'orderBy() on a select sorts by property paths and expressions; it cannot sort by an aggregate ' +
  '(`.size()`, `.max()`, `Expr.count()`, …), which it would read as the path itself. ' +
  'Group the select and sort the groups: ' +
  "`Shape.select((s) => ({node: s, n: s.items.size()})).groupBy('node').orderBy('n', 'DESC')`.";

/** One item an orderBy callback returned, as a sort key. Anything else is refused, never dropped. */
function sortKeyOf(nodeShape: NodeShapeData, item: unknown): SortKey {
  if (isLinkedInstance(item, SetSize) || isLinkedInstance(item, AggregateExpression)) {
    // A SetSize is a QueryPrimitive over the counted path, so it used to be read as that path:
    // `orderBy(p => p.friends.size())` sorted by the friends' ids, not by how many there are.
    throw new Error(AGGREGATE_SORT_REFUSAL);
  }
  if (isLinkedInstance(item, QueryBuilderObject)) {
    const path = new PropertyPath(nodeShape, FieldSet.collectPropertySegments(item));
    const filter = FieldSet.inlineFilterOf(item);
    return filter ? {path, where: filter.where, whereIndex: filter.index} : {path};
  }
  if (isExpressionNode(item)) {
    if (containsAggregate(item.ir)) throw new Error(AGGREGATE_SORT_REFUSAL);
    return {expression: closeExpression(item)};
  }
  throw new Error(
    'orderBy(): the callback must return a property path, an expression (`p.name.strlen()`) or ' +
    `an array of them; it returned ${item === null ? 'null' : typeof item}.`,
  );
}

/**
 * The shape class of a query set's members: the least specific authored class, else the shape the
 * set's relation resolves to (`sh:node`, or for a relation declared with `sh:class` only, the
 * shape targeting that class), through its adapter when it exists only as data. A function, not a
 * member, so it reserves no name on the query proxies.
 */
function memberShapeClass(set: QueryShapeSet<any>): ShapeConstructor | undefined {
  const original = set.getOriginalValue();
  if ([...original].every((member) => member?.nodeShape)) {
    const authored = original.getLeastSpecificShape();
    if (authored) return authored;
  }
  const shapeId = set.property ? resolveRelationShape(set.property).shapeId : undefined;
  return shapeId ? resolveShapeConstructor(shapeId) : undefined;
}

/**
 * A quantifier over a set's members, read as the set's member shape (its cast, if any:
 * `p.pets.as(Dog).some(…)`). A filter on the set (`p.friends.where(A).some(B)`) is part of what a
 * member must satisfy: `some` is A and B, `every` "none is A and not B", `none` "none is A and B".
 * A function, not a member, so it reserves no name on the query proxies.
 */
function quantified(set: QueryShapeSet<any>, predicate: ExpressionNode | ExistsCondition, negated: boolean): ExistsCondition {
  const segmentIds = traceFrom(FieldSet.collectPropertySegments(set).map((s) => s.id), set);
  // The set's own filter (`d.shops.where(…).some(…)`), on the relation it was written on: the
  // members of that relation are the ones it keeps.
  let filtered: QueryBuilderObject | undefined = set;
  let index = segmentIds.length - 1;
  while (filtered && !filtered.wherePath) {
    filtered = filtered.subject as QueryBuilderObject | undefined;
    index--;
  }
  let condition = predicate;
  let path = segmentIds;
  let memberShapeId = memberShapeClass(set)?.shape?.id;
  if (filtered?.wherePath && index >= 0) {
    if (index < segmentIds.length - 1) {
      // Below the filtered relation: a quantifier of its own, inside the one over that relation.
      condition = new ExistsCondition(segmentIds.slice(index + 1), shiftOuterPaths(predicate, 1), false, [], memberShapeId);
      path = traceFrom(segmentIds.slice(0, index + 1), set);
      memberShapeId = isLinkedInstance(filtered, QueryShapeSet)
        ? memberShapeClass(filtered)?.shape?.id
        : (filtered.getOriginalValue() as Shape | undefined)?.nodeShape?.id;
    }
    condition = bothHold(conditionOf(filtered.wherePath), condition);
  }
  writtenHere(path);
  return new ExistsCondition(path, condition, negated, [], memberShapeId);
}

/** `path` once more, its end named `name`: a path of its own, as the same object may be selected unnamed too. */
function sharing<Q extends QueryBuilderObject>(path: Q, name: string): Q {
  if (!name) throw new Error(".as('…') needs a name: the paths of a select named alike end at the same node.");
  if (!path.property) throw new Error(`.as('${name}') names the end of a path; the subject of the query has none.`);
  const original = path.getOriginalValue();
  const subject = path.subject as any;
  const named: QueryBuilderObject = isLinkedInstance(path, QueryShapeSet)
    ? QueryShapeSet.create(original as ShapeSet, path.property, subject)
    : isLinkedInstance(path, QueryShape)
      ? QueryShape.create(original as Shape, path.property, subject)
      : QueryBuilderObject.generatePathValue(path.property, subject);
  named.wherePath = path.wherePath;
  named.sharedAs = name;
  return named as Q;
}

/** The name `.matches()` was given: itself, or the one the path has. */
function sharedNameFrom(other: string | QueryBuilderObject): string {
  if (typeof other === 'string') return other;
  if (!other?.sharedAs) {
    throw new Error(".matches(path) needs a named path: `const hobby = p.bestFriend.hobby.as('hobby')`, then `p.hobbies.matches(hobby)`.");
  }
  return other.sharedAs;
}

/**
 * Every node of a shape, as a set in the callback being evaluated: what `Shape.match()` answers.
 * It hangs on the callback's own node like a relation (`matchPropertyShape`), and is one row's set
 * like a relation's, but follows no link: its condition says which nodes belong with the row.
 */
export function matchSet<S extends Shape>(
  shapeClass: ShapeConstructor<S>,
  condition?: WhereClause<S>,
): QShapeSet<S, QueryShape<Shape, null, ''>, `match(${string})`> {
  const row = currentParameter();
  if (!isLinkedInstance(row, QueryShape)) {
    throw new Error(
      `${shapeClass.shape?.label ?? shapeClass.name}.match() is a set inside another query's callback, as in ` +
        '`District.select((d) => ({shops: Shop.match((s) => s.location.within(d.boundary)).select((s) => s.name)}))`. ' +
        'On its own, use `.select()` and `.where()`.',
    );
  }
  const set = QueryShapeSet.create<S>(
    new ShapeSet<S>([createShapeTarget(shapeClass)]),
    matchPropertyShape(shapeClass.shape.id),
    row as QueryShape<any>,
  );
  return (condition === undefined ? set : set.where(condition)) as unknown as QShapeSet<
    S,
    QueryShape<Shape, null, ''>,
    `match(${string})`
  >;
}

/**
 * `memberShapeClass`, else the base Shape: a relation with no resolvable shape (`sh:class` only,
 * no shape targeting the class) still allows `equals` and `id` on its members.
 */
function memberShapeClassOrBase(set: QueryShapeSet<any>): ShapeConstructor {
  return memberShapeClass(set) ?? (Shape as unknown as ShapeConstructor);
}

export class QueryShapeSet<
  S extends Shape = Shape,
  Source = any,
  Property extends string | number | symbol = any,
> extends QueryBuilderObject<ShapeSet<S>, Source, Property> {
  public queryShapes: CoreSet<QueryShape>;
  private proxy;

  constructor(
    _originalValue?: ShapeSet<S>,
    property?: PropertyShapeData,
    subject?: QueryShape<any> | QueryShapeSet<any>,
  ) {
    super(property, subject);
    this.originalValue = _originalValue;

    //Note that QueryShapeSet intentionally does not store the _originalValue shape set, because it manipulates this.queryShapes
    // and then recreates the original shape set when getOriginalValue() is called
    this.queryShapes = new CoreSet(
      _originalValue?.map((shape) =>
        QueryShape.create(shape, property, subject),
      ),
    );
  }

  static create<S extends Shape = Shape>(
    originalValue: ShapeSet<S>,
    property: PropertyShapeData,
    subject: QueryShape<any> | QueryShapeSet<any>,
  ) {
    let instance = new QueryShapeSet<S>(originalValue, property, subject);

    let proxy = this.proxifyShapeSet<S>(instance);
    return proxy;
  }

  static proxifyShapeSet<T extends Shape = Shape>(
    queryShapeSet: QueryShapeSet<T>,
  ) {
    let originalShapeSet = queryShapeSet.getOriginalValue();

    queryShapeSet.proxy = new Proxy(queryShapeSet, {
      get(target, key, receiver) {
        if (key === TO_EXPRESSION) return () => target[TO_EXPRESSION]();
        //if the key is a string
        if (typeof key === 'string') {
          //if this is a get method that is implemented by the QueryShapeSet, then use that
          if (key in queryShapeSet) {
            //if it's a function, then bind it to the queryShape and return it so it can be called
            if (typeof queryShapeSet[key] === 'function') {
              return target[key].bind(target);
            }
            //if it's a get method, then return that
            //NOTE: we may not need this if we don't use any get methods in QueryValue classes?
            return queryShapeSet[key];
          }

          //if not, then a method/accessor was called that likely fits with the methods of the original SHAPE of the items in the shape set
          //As in Shape.friends.name -> key would be name, which is requested from (each item in!) a ShapeSet of Shapes
          //So here we find back the shape that all items have in common, and then find the property shape that matches the key
          //NOTE: this will only work if the key corresponds with an accessor in the shape that uses a @linkedProperty decorator
          const valueShape = memberShapeClass(queryShapeSet)?.shape ?? null;
          if (!valueShape && queryShapeSet.property?.valueShape) {
            // Not an undecorated key: the set's shape itself is missing.
            throw unresolvedValueShapeError(
              `Shape class not found for ${queryShapeSet.property.valueShape.id}`,
              queryShapeSet.property,
            );
          }
          let propertyShape: PropertyShapeData = valueShape
            ? getPropertyShapes(valueShape, true).find(
                (propertyShape) => propertyShape.label === key,
              )
            : undefined;

          //if the property shape is found
          if (propertyShape) {
            return queryShapeSet.callPropertyShapeAccessor(propertyShape);
          } else if (key === 'matches') {
            return (other: string | QueryBuilderObject) => sharing(queryShapeSet, sharedNameFrom(other));
          } else if (
            //else if a genuine collection method of the ShapeSet is called
            //(.forEach()/.map()/… — including symbol methods like iteration)
            originalShapeSet[key] &&
            typeof originalShapeSet[key] === 'function'
          ) {
            //then return that method and bind the original value as 'this'
            return originalShapeSet[key].bind(originalShapeSet);
          } else if (typeof key === 'string' && !INTEROP_PASSTHROUGH_KEYS.has(key)) {
            // Same policy as the single-node proxy: an undecorated string key
            // is a genuine misuse (it would silently return a broken path over
            // the set → silently-wrong results). Throw. Interop/framework keys
            // and symbols pass through.
            throw new Error(
              `${valueShape?.label ?? 'shape'}.${key} is accessed in a query, but it does not have a @linkedProperty decorator. Queries can only access decorated get/set methods (@objectProperty / @literalProperty).`,
            );
          }
        }
        //otherwise return the value of the property on the original shape
        return originalShapeSet[key];
      },
    });
    return queryShapeSet.proxy;
  }

  /** The members, read as another shape. */
  as<ShapeClass extends typeof Shape>(shape: ShapeClass): QShapeSet<InstanceType<ShapeClass>, Source, Property>;
  /** Name the node at the end of this path: selected paths with one name end at the same node. */
  as(name: string): this;
  as<ShapeClass extends typeof Shape>(
    shape: ShapeClass | string,
  ): QShapeSet<InstanceType<ShapeClass>, Source, Property> | this {
    if (typeof shape === 'string') return sharing(this, shape);
    // A relation behind a set has no value of its own to start from.
    const existing: {id?: string}[] = this.originalValue ? [...(this.originalValue as any)] : [undefined];
    const newOriginal = new ShapeSet(existing.map((one) => createShapeTarget(shape as any, one?.id)));
    const cast = QueryShapeSet.create(newOriginal, this.property, this.subject as any);
    // An inline filter before the cast (`p.friends.where(…).as(Employee)`) stays on the segment.
    cast.wherePath = this.wherePath;
    cast.sharedAs = this.sharedAs;
    return cast;
  }

  add(item) {
    this.queryShapes.add(item);
  }

  concat(other: QueryShapeSet): QueryShapeSet {
    if (other) {
      if (isLinkedInstance(other, QueryShapeSet)) {
        (other as QueryShapeSet).queryShapes.forEach(
          this.queryShapes.add.bind(this.queryShapes),
        );
      } else {
        throw new Error('Unknown type: ' + other);
      }
    }
    return this;
  }

  getOriginalValue() {
    return new ShapeSet(
      this.queryShapes.map((shape) => {
        return shape.originalValue;
      }),
    ) as ShapeSet<S>;
  }

  callPropertyShapeAccessor(
    propertyShape: PropertyShapeData,
  ): QueryShapeSet | QueryPrimitiveSet {
    //call the get method for that property shape on each item in the shape set
    //and return the result as a new shape set
    let result: QueryPrimitiveSet | QueryShapeSet; //QueryValueSetOfSets;

    //if we expect the accessor to return a Primitive (string,number,boolean,Date)
    if (isSameRef(propertyShape.nodeKind, shacl.Literal)) {
      //then return a Set of QueryPrimitives
      result = new QueryPrimitiveSet(null, propertyShape, this);
      const extension = extensionDatatype(propertyShape.datatype?.id);
      if (extension) result = wrapSetWithExtension(result as QueryPrimitiveSet<any>, extension);
    } else {
      // result = QueryValueSetOfSets.create(propertyShape, this); //QueryShapeSet.create(null, propertyShape, this);
      result = QueryShapeSet.create(null, propertyShape, this);
    }
    let expectSingleValues =
      typeof propertyShape.maxCount === 'number' && propertyShape.maxCount <= 1;

    this.queryShapes.forEach((shape) => {
      //access the propertyShapes accessor,
      // since the shape should already be converted to a QueryShape, the result is a QueryValue also
      let shapeQueryValue = shape[propertyShape.label];

      //only add results if something was actually returned, if the property is not defined for this shape the result can be undefined
      if (shapeQueryValue) {
        if (expectSingleValues) {
          (result as any).add(shapeQueryValue);
        } else if (isLinkedInstance(result, QueryPrimitiveSet)) {
          // A multi-valued literal (`p.friends.nickNames`): each member answers a set of
          // primitives; merge their contents.
          for (const value of (shapeQueryValue as QueryPrimitiveSet<any>).values()) result.add(value);
        } else {
          //if each of the shapes in a set return a new shapeset for the request accessor
          //then we merge all the returned values into a single shapeset
          (result as QueryShapeSet).concat(shapeQueryValue);
        }
      }
    });
    return result;
  }

  /**
   * The types of the set's members (`p.friends.$type()`): see {@link QueryShape.$type}.
   */
  $type<Self>(this: Self): QShapeSet<Shape, Self, '$type'> {
    return QueryShapeSet.create(
      new ShapeSet([createShapeTarget(Shape)]),
      nodeTypePropertyShape(),
      this as unknown as QueryShapeSet<any>,
    ) as unknown as QShapeSet<Shape, Self, '$type'>;
  }

  /**
   * Some member of the set is `value`: `t.$type().equals({id: C})`, `p.friends.equals({id})`. The
   * same as `some((m) => m.equals(value))`: an EXISTS of its own, so it leaves the set's values in
   * the projection alone and two of them combine (`t.$type().equals(A).and(t.$type().equals(B))`
   * holds for a node of both types). `.not()` is "no member is `value`", as `none(…)` is.
   * Inside another set's `some`/`every`/`none` callback it is an EXISTS inside that one
   * (`p.friends.some((f) => f.$type().equals({id: C}))`).
   */
  equals(value: NodeReferenceValue | QShape<any> | PendingQueryContext): ExistsCondition {
    return this.some(((member: QShape<any>) => member.equals(value as NodeReferenceValue)) as unknown as WhereClause<S>);
  }

  //countable?, resultKey?: string
  size(): SetSize<this> {
    //when count() is called we want to count the number of items in the entire query path
    return new SetSize(this); //countable, resultKey
  }

  // get testItem() {}
  where(validation: WhereClause<S>): this {
    if (
      (this.getPropertyPath() as QueryStep[]).some(
        (step) => (step as PropertyQueryStep).where,
      )
    ) {
      throw new Error(
        'You cannot call where() from within a where() clause. Consider using some() or every() instead',
      );
    }
    // A set of its own: the callback may hold on to this one (`({friends}) => …`) and use it unfiltered.
    const filtered = QueryShapeSet.create(this.originalValue, this.property, this.subject as any);
    filtered.sharedAs = this.sharedAs;
    filtered.wherePath = processWhereClause(inCallback(validation), memberShapeClassOrBase(this));
    return filtered as this;
  }

  select<QF = unknown>(
    subQueryFn: QueryBuildFn<S, QF>,
  ): FieldSet<QF, QueryShapeSet<S, Source, Property>> {
    const parentSegments = FieldSet.collectPropertySegments(this);
    const fs = FieldSet.forSubSelect<QF, QueryShapeSet<S, Source, Property>>(
      memberShapeClassOrBase(this),
      subQueryFn as any,
      parentSegments,
      this,
    );
    return fs;
  }

  selectAll(): FieldSet<
    SelectAllQueryResponse<S>,
    QueryShapeSet<S, Source, Property>
  > {
    const memberClass = memberShapeClass(this);
    if (!memberClass?.shape) {
      throw new Error(
        `selectAll() on '${this.property?.label}': its members have no shape to list properties from ` +
          `(a sh:class no shape targets). Declare sh:node on the property, or select fields with select().`,
      );
    }
    const propertyLabels = getUniquePropertyShapes(memberClass.shape)
      .map((propertyShape) => propertyShape.label);
    return this.select((shape) =>
      propertyLabels.map((label) => (shape as any)[label]),
    );
  }

  /** Some member satisfies the condition. Without one, the set has a member (`d.shops.where(…).some()`). */
  some(validation?: WhereClause<S>): ExistsCondition {
    return quantified(this, this.buildPredicateExpression(validation), false);
  }

  every(validation: WhereClause<S>): ExistsCondition {
    // every(fn) = NOT EXISTS(path WHERE NOT(fn))
    return quantified(this, this.buildPredicateExpression(validation).not(), true);
  }

  /** No member satisfies the condition. Without one, the set is empty. */
  none(validation?: WhereClause<S>): ExistsCondition {
    // none(fn) = NOT EXISTS(path WHERE fn) = some(fn).not()
    return quantified(this, this.buildPredicateExpression(validation), true);
  }

  private buildPredicateExpression(condition: WhereClause<S> | undefined): ExpressionNode | ExistsCondition {
    // "It has a member": the member is there.
    if (condition === undefined) return tracedAliasExpression([]).isDefined();
    const validation = inCallback(condition);
    if (validation instanceof Function) {
      const proxy = createProxiedPathBuilder(memberShapeClassOrBase(this)) as any;
      return inScopeOf(proxy, () => {
        // A quantifier on the member's own path (`f.$type().equals(C)`, `f.friends.some(…)`) is an
        // EXISTS inside this one.
        return closeCondition(conditionFrom(validation(proxy), 'Validation callback must return an ExpressionNode or ExistsCondition'));
      });
    }
    if (isExpressionNode(validation) || isExistsCondition(validation)) {
      return validation;
    }
    throw new Error('Expected a callback or ExpressionNode for some/every/none');
  }
}
brandLinkedClass(QueryShapeSet, '@_linked/core', 'QueryShapeSet');


export class QueryShape<
  S extends Shape = Shape,
  Source = any,
  Property extends string | number | symbol = any,
> extends QueryBuilderObject<S, Source, Property> {
  private proxy;

  constructor(
    public originalValue: S,
    property?: PropertyShapeData,
    subject?: QueryShape<any> | QueryShapeSet<any>,
  ) {
    super(property, subject);
  }

  get id() {
    return (
      (this.originalValue as Shape).__queryContextId ||
      this.originalValue['id']
    );
  }

  static create(
    original: Shape,
    property?: PropertyShapeData,
    subject?: QueryShape<any> | QueryShapeSet<any>,
  ) {
    let instance = new QueryShape(original, property, subject);
    let proxy = this.proxifyQueryShape(instance);
    return proxy;
  }

  private static proxifyQueryShape<T extends Shape>(queryShape: QueryShape<T>) {
    let originalShape = queryShape.originalValue;
    queryShape.proxy = new Proxy(queryShape, {
      get(target, key, receiver) {
        if (key === TO_EXPRESSION) return () => target[TO_EXPRESSION]();
        // A list property (`list: true`) is read as a whole: nothing reaches into its cells or
        // members. A refused method is still a function (the query machinery tests for some by
        // their type) and throws when called.
        const list = typeof key === 'string' && queryShape.property?.list ? queryShape.property : undefined;
        if (list && LIST_REFUSED_METHODS.has(key as string)) {
          return () => {
            throw listOperationError(list, key as string);
          };
        }
        if (
          list &&
          !(key in queryShape) &&
          !INTEROP_PASSTHROUGH_KEYS.has(key as string) &&
          !getPropertyShapeByLabel(originalShape.constructor as typeof Shape, key as string)
        ) {
          throw listOperationError(list, key as string);
        }
        //if the key is a string
        if (typeof key === 'string') {
          //if this is a get method that is implemented by the QueryShape, then use that
          if (key in queryShape) {
            //if it's a function, then bind it to the queryShape and return it so it can be called
            if (typeof queryShape[key] === 'function') {
              return target[key].bind(target);
            }
            //if it's a get method, then return that
            //NOTE: we may not need this if we don't use any get methods in QueryValue classes?
            return queryShape[key];
          }

          //if not, then a method/accessor of the original shape was called
          //then check if we have indexed any property shapes with that name for this shapes NodeShapeData
          //NOTE: this will only work with a @linkedProperty decorator
          let propertyShape = getPropertyShapeByLabel(
            originalShape.constructor as typeof Shape,
            key,
          );
          if (propertyShape) {
            return QueryBuilderObject.generatePathValue(propertyShape, target);
          }
          if (key === 'matches') return (other: string | QueryBuilderObject) => sharing(target, sharedNameFrom(other));
        }
        // A string key that is neither a QueryShape member nor a decorated
        // property is a genuine misuse: it would silently return the raw value
        // and the query would run with a broken path (silently-wrong results).
        // Throw. Symbols and framework/interop keys pass through untouched so
        // promise-awaiting, React, and serializers can still introspect the proxy.
        if (typeof key === 'string' && !INTEROP_PASSTHROUGH_KEYS.has(key)) {
          throw new Error(
            `${originalShape.constructor.name}.${key} is accessed in a query, but it does not have a @linkedProperty decorator. Queries can only access decorated get/set methods (@objectProperty / @literalProperty).`,
          );
        }
        return originalShape[key];
      },
    });
    return queryShape.proxy;
  }

  /** The node, read as another shape. */
  as<ShapeClass extends typeof Shape>(shape: ShapeClass): QShape<InstanceType<ShapeClass>, Source, Property>;
  /** Name the node at the end of this path: selected paths with one name end at the same node. */
  as(name: string): this;
  as<ShapeClass extends typeof Shape>(
    shape: ShapeClass | string,
  ): QShape<InstanceType<ShapeClass>, Source, Property> | this {
    if (typeof shape === 'string') return sharing(this, shape);
    const newOriginal = createShapeTarget(shape as any, this.originalValue.id);
    // A cast query context is still that context.
    const {__queryContextName, __queryContextId} = this.originalValue as any;
    if (__queryContextName !== undefined) Object.assign(newOriginal, {__queryContextName, __queryContextId});
    const cast = QueryShape.create(newOriginal, this.property, this.subject as any);
    // An inline filter before the cast (`p.bestFriend.where(…).as(Employee)`) stays on the segment.
    cast.wherePath = this.wherePath;
    cast.sharedAs = this.sharedAs;
    // A cast root starts the same paths as the root it was cast from.
    if (!this.subject) (cast as {[SCOPE_ROOT]?: object})[SCOPE_ROOT] = rootOfPath(this);
    return cast;
  }

  equals(otherValue: NodeReferenceValue | QShape<any> | PendingQueryContext): ExpressionNode {
    return nodeEquals(this, otherValue);
  }

  /**
   * The node's types: its `rdf:type` values, IRI nodes (`{id}`), multi-valued. `$`-prefixed members
   * are facts about the node, not shape fields, so no property of the shape can shadow them.
   *
   * - a field: `Thing.select((t) => [t.name, t.$type()])` gives `{id, name, $type: [{id}, …]}`;
   * - a group key: `.select((t) => ({kind: t.$type(), n: Expr.count()})).groupBy('kind')` makes one
   *   group per type, so a node with two types is in two groups (the counts add up to more than
   *   the number of nodes);
   * - a filter: `.where((t) => t.$type().equals({id: C}))` (some type is C), `.some(…)`, `.none(…)`;
   * - a sort key, and on nested paths (`p.bestFriend.$type()`).
   *
   * The types are what the store answers for `rdf:type`: on a store that infers classes (an
   * inferring Fuseki, through `rdfs:subClassOf`) the stored and the inferred types.
   */
  $type<Self>(this: Self): QShapeSet<Shape, Self, '$type'> {
    return QueryBuilderObject.generatePathValue(
      nodeTypePropertyShape(),
      this as unknown as QueryShape<any>,
    ) as unknown as QShapeSet<Shape, Self, '$type'>;
  }

  /**
   * The node's IRI as a string (SPARQL `STR`), so a node can be compared by its IRI:
   * `.where((p) => p.str().gt(lastId))` is the cursor of a list paged by subject
   * (`.orderBy((p) => p)`).
   */
  str(): ExpressionNode {
    return toExpressionNode(this).str();
  }

  /**
   * The node is an IRI (SPARQL `isIRI`), not a blank node: `.where((c) => c.isIri())` keeps the
   * named subjects, `p.bestFriend.isIri()` tests a relation's value. On a paged select the filter
   * applies before the page is cut, so a page holds as many named subjects as asked.
   */
  isIri(): ExpressionNode {
    return toExpressionNode(this).isIri();
  }

  /** The node is a blank node (SPARQL `isBlank`): `.minus((c) => c.isBlank())` leaves them out. */
  isBlank(): ExpressionNode {
    return toExpressionNode(this).isBlank();
  }

  /** The relation has a value (SPARQL `BOUND`): `.where((k) => k.ofShape.isDefined())`. */
  isDefined(): ExpressionNode {
    return toExpressionNode(this).isDefined();
  }

  /** The relation has no value (SPARQL `!BOUND`). */
  isNotDefined(): ExpressionNode {
    return toExpressionNode(this).isNotDefined();
  }

  /**
   * How many distinct nodes the relation points to, over a group of a grouped select
   * (`.groupBy(…)`), else per row (SPARQL `COUNT(DISTINCT …)`). A multi-valued relation counts
   * its values with `.size()`.
   */
  countDistinct(): AggregateExpression<number> {
    return toExpressionNode(this).countDistinct();
  }

  oneOf(values: (NodeReferenceValue | QShape<any>)[]): ExpressionNode {
    return toExpressionNode(this).oneOf(values.map(operand));
  }
  notOneOf(values: (NodeReferenceValue | QShape<any>)[]): ExpressionNode {
    return toExpressionNode(this).notOneOf(values.map(operand));
  }

  select<QF = unknown>(
    subQueryFn: QueryBuildFn<S, QF>,
  ): FieldSet<QF, QueryShape<S, Source, Property>> {
    // A sub-select on a project-authored value shape has no authored class, so fall
    // back to the metadata-derived constructor. Without it this returned undefined and
    // FieldSet.forSubSelect failed reading `.shape` off it, far from the cause.
    const leastSpecificShape = resolveShapeConstructor(
      (this.getOriginalValue() as Shape).nodeShape.id,
    );
    const parentSegments = FieldSet.collectPropertySegments(this);
    const fs = FieldSet.forSubSelect<QF, QueryShape<S, Source, Property>>(
      leastSpecificShape,
      subQueryFn as any,
      parentSegments,
      this,
    );
    return fs;
  }

  selectAll(): FieldSet<
    SelectAllQueryResponse<S>,
    QueryShape<S, Source, Property>
  > {
    // Same as `select()` above: runtime shapes resolve through the adapter.
    const shapeId = (this.getOriginalValue() as Shape).nodeShape.id;
    const leastSpecificShape = resolveShapeConstructor(shapeId);
    // An IRI that is registered nowhere resolves to nothing, and reading `.shape` off
    // it produced a bare "Cannot read properties of undefined" from inside the field
    // walk — a message that named neither the shape nor this call. Say which shape.
    if (!leastSpecificShape) {
      throw new Error(
        `selectAll() cannot resolve a shape for '${shapeId}'. It is registered neither ` +
          `as a class nor as metadata, so its properties are unknown.`,
      );
    }
    const propertyLabels = getUniquePropertyShapes(leastSpecificShape.shape)
      .map((propertyShape) => propertyShape.label);
    return this.select((shape) =>
      propertyLabels.map((label) => (shape as any)[label]),
    );
  }

  // count(countable: QueryBuilderObject, resultKey?: string): SetSize<this> {
  //   return new SetSize(this, countable, resultKey);
  //   // return this._count;
  // }
}
brandLinkedClass(QueryShape, '@_linked/core', 'QueryShape');



/**
 * Concrete query wrapper for JS primitive values (string, number, boolean, Date).
 *
 * Replaces the former abstract class + subclasses (QueryString, QueryNumber,
 * QueryBoolean, QueryDate) — the type parameter T carries the primitive type,
 * so separate subclasses are unnecessary.
 */
export class QueryPrimitive<
  T,
  Source = any,
  Property extends string | number | symbol = any,
> extends QueryBuilderObject<T, Source, Property> {
  constructor(
    public originalValue?: T,
    public property?: PropertyShapeData,
    public subject?: QueryShape<any> | QueryShapeSet<any> | QueryPrimitiveSet,
  ) {
    super(property, subject);
  }

  /** Name the value at the end of this path: selected paths with one name end at the same value. */
  as(name: string): this {
    return sharing(this, name);
  }

  equals(otherValue: ComparisonValue): ExpressionNode {
    const self = toExpressionNode(this);
    return self.eq(operand(otherValue));
  }

  oneOf(values: ComparisonValue[]): ExpressionNode {
    return toExpressionNode(this).oneOf(values.map(operand));
  }
  notOneOf(values: ComparisonValue[]): ExpressionNode {
    return toExpressionNode(this).notOneOf(values.map(operand));
  }

  where(validation: InlinePrimitiveWhere): this {
    // For inline where on a primitive (p.hobby.where(h => h.equals(...))),
    // pass a clone that produces alias expressions (the bound value itself)
    // rather than property traversals
    const selfAsAlias = new InlineWhereProxy(this);
    // The callback is typed by what `InlineWhereProxy` answers (`equals`), narrower than the
    // shape-path callback `processWhereClause` takes; it is called with that proxy only.
    // A value of its own, as for a relation: the one it is called on stays unfiltered.
    const filtered = wrapWithExpressionProxy(new QueryPrimitive(this.originalValue, this.property, this.subject));
    filtered.sharedAs = this.sharedAs;
    filtered.wherePath = processWhereClause(inCallback(validation) as WhereClause<any>, selfAsAlias as any);
    return filtered as this;
  }
}
brandLinkedClass(QueryPrimitive, '@_linked/core', 'QueryPrimitive');



export class QueryPrimitiveSet<
  QPrimitive extends QueryPrimitive<any> | null = null,
> extends QueryBuilderObject<any, any, any> {
  public contents: CoreSet<QPrimitive>;

  constructor(
    public originalValue?: JSNonNullPrimitive[],
    public property?: PropertyShapeData,
    public subject?: QueryShapeSet<any> | QueryShape<any>,
    items?,
  ) {
    super(property, subject);
    this.contents = new CoreSet(items);
  }

  add(item) {
    this.contents.add(item);
  }

  values() {
    return [...this.contents.values()];
  }

  /** Name the value at the end of this path: selected paths with one name end at the same value. */
  as(name: string): this {
    return sharing(this, name);
  }

  /** End at the same value as another path of the select: the name given to it with `.as()`, or that path. */
  matches(other: string | QueryBuilderObject): this {
    return sharing(this, sharedNameFrom(other));
  }

  //this is needed because we extend CoreSet which has a createNew method but does not expect the constructor to have arguments
  createNew(...args): this {
    return new (<any>this.constructor)(
      this.property,
      this.subject,
      ...args,
    ) as this;
  }

  //TODO: see if we can merge these methods of QueryPrimitive and QueryPrimitiveSet
  // so that they're only defined once
  equals(other): ExpressionNode {
    return toExpressionNode(this).eq(operand(other));
  }

  getPropertyStep(): QueryStep {
    if (this.contents.size > 1) {
      throw new Error(
        'This should never happen? Not implemented: get property path for a QueryPrimitiveSet with multiple values',
      );
    }
    return this.contents.first().getPropertyStep();
  }

  getPropertyPath(): QueryPropertyPath {
    if (this.contents.size > 1) {
      throw new Error(
        'This should never happen? Not implemented: get property path for a QueryPrimitiveSet with multiple values',
      );
    }
    //here we let the first item in the set return its property path, because all items will be the same
    //however, sometimes the path goes through the subject of this SET rather than the individual items (which have an individual shape as subject)
    //so we pass the subject of this set so it can be used
    let first = this.contents.first();
    if (first) {
      (first.subject as QueryShapeSet).wherePath =
        (first.subject as QueryShapeSet).wherePath || this.subject.wherePath;
      return first.getPropertyPath();
    } else {
      console.warn(
        `QueryPrimitiveSet without items. From ${this.subject.getOriginalValue().nodeShape.label}.${this.property.label}.  What to return as property path?`,
      );
      return this.subject.getPropertyPath();
    }
  }

  //countable, resultKey?: string
  size(): SetSize<this> {
    return new SetSize(this as QueryPrimitiveSet);
    //countable, resultKey
  }

  /** The smallest of the values (SPARQL `MIN`): per row, or over a group of a grouped select. */
  min(): AggregateExpression<PrimitiveSetValue<QPrimitive>> {
    return this.valuesExpression().min() as AggregateExpression<PrimitiveSetValue<QPrimitive>>;
  }

  /** The largest of the values (SPARQL `MAX`): per row, or over a group of a grouped select. */
  max(): AggregateExpression<PrimitiveSetValue<QPrimitive>> {
    return this.valuesExpression().max() as AggregateExpression<PrimitiveSetValue<QPrimitive>>;
  }

  /** The values as one traced expression (the property, reached through the path). */
  private valuesExpression(): ExpressionNode {
    return toExpressionNode(this);
  }
}
brandLinkedClass(QueryPrimitiveSet, '@_linked/core', 'QueryPrimitiveSet');

/** The value type of a multi-valued literal path's members. */
type PrimitiveSetValue<QPrimitive> = QPrimitive extends QueryPrimitive<infer V> ? V : unknown;


export class SetSize<Source = null> extends QueryPrimitive<number, Source> {
  constructor(
    public subject: QueryShapeSet | QueryShape | QueryPrimitiveSet,
    public countable?: QueryBuilderObject,
    public label?: string,
  ) {
    super();
  }

  /** The count as an expression (`aggregate_expr`), for a condition or a computed value. */
  countExpression(): ExpressionNode {
    const counted = toExpressionNode(this.subject);
    return new ExpressionNode({kind: 'aggregate_expr', name: 'count', args: [counted.ir]}, counted._refs);
  }

  // Comparisons on the count (lowered to a HAVING clause on COUNT(…)).
  equals(v: any): ExpressionNode { return this.countExpression().eq(operand(v)); }
  eq(v: any): ExpressionNode { return this.countExpression().eq(operand(v)); }
  neq(v: any): ExpressionNode { return this.countExpression().neq(operand(v)); }
  notEquals(v: any): ExpressionNode { return this.countExpression().neq(operand(v)); }
  gt(v: any): ExpressionNode { return this.countExpression().gt(operand(v)); }
  greaterThan(v: any): ExpressionNode { return this.countExpression().gt(operand(v)); }
  gte(v: any): ExpressionNode { return this.countExpression().gte(operand(v)); }
  greaterThanOrEqual(v: any): ExpressionNode { return this.countExpression().gte(operand(v)); }
  lt(v: any): ExpressionNode { return this.countExpression().lt(operand(v)); }
  lessThan(v: any): ExpressionNode { return this.countExpression().lt(operand(v)); }
  lte(v: any): ExpressionNode { return this.countExpression().lte(operand(v)); }
  lessThanOrEqual(v: any): ExpressionNode { return this.countExpression().lte(operand(v)); }

  as(label: string) {
    this.label = label;
    return this;
  }

  getPropertyPath(): QueryPropertyPath {
    //count the last property in the path
    //use the label of the last property as the label of the count step
    let countable = this.subject.getPropertyStep();
    let self: SizeStep = {
      count: [countable],
      label: this.label || this.subject.property.label,
    };

    //request the path of the subject's subject (the parent of the parent)
    //and add the SizeStep to that path, since we already used the subject as the thing that's counted
    if (this.subject.subject) {
      let path = this.subject.subject.getPropertyPath();
      path.push(self);
      return path;
    }
    return [self];
  }
}

