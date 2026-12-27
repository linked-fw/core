/**
 * Proves the corpus covers core's public DSL: every public member of the DSL's classes, interfaces
 * and option types is used by a case (or a contract shape), or is listed here with the reason it has
 * no JSON of its own. A member added to core fails the contract test until it has one or the other.
 */
import {readFunctions, readInstanceCalls, readMembers, readSource} from './source';

interface Surface {
  title: string;
  /** `path#Declaration` under `src/`, or a path alone for the functions it exports. */
  from: string[];
  /** Feature ids (or their prefixes) whose cases count; `shapes` for the declarations of the fixture shapes. */
  usedBy: string[] | 'shapes';
  /** Called on the class itself, by this name; any other surface counts calls on an instance only. */
  statics?: RegExp;
  /** `statics` are the only calls that count. */
  staticOnly?: boolean;
  /** The members are options, given as keys, not called. */
  options?: boolean;
  /** The interfaces a query calls it through. */
  through?: string[];
  /** Member → why it has no case. */
  without?: Record<string, string>;
}

export interface CoverageRow {
  surface: string;
  member: string;
  cases?: string[];
  /** Core refuses every use of it in the cases. */
  refused?: boolean;
  without?: string;
}

const RUNS = 'runs the query; the JSON is that of the query itself';
const INTERNAL = 'internal to core';
const ACCESS_CHECK = 'about a lowered query, which has no form on the wire; for the access check of a data server';
const PLUMBING = 'reads the query back, no JSON of its own';
const CATALOG = 'a second set of shapes for one query, which a library may design its own way';
const ADAPTER = 'makes a class for a shape given as data';
/** The class of a shape: `Person`, not `FieldSet`, `Expr` or a builder. */
const SHAPE_CLASS = /^(?!FieldSet$|Expr$)(?!.*(Builder|Graph)$)/;
const PROMISE = {exec: RUNS, live: RUNS, then: RUNS, catch: RUNS, finally: RUNS};
const BUILDER = {
  ...PROMISE,
  shape: PLUMBING,
  catalog: PLUMBING,
  toJSON: 'writes the `wire` of every case',
  fromJSON: 'decodes; every case is decoded and encoded again',
  toRawInput: INTERNAL,
  requiredFeatures: INTERNAL,
};

const EXPRESSION_METHODS = ['Base', 'Numeric', 'String', 'Date', 'Boolean', 'Aggregate'].map(
  (kind) => `expressions/ExpressionMethods.ts#${kind === 'Aggregate' ? kind : `${kind}Expression`}Methods`,
);

const SURFACES: Surface[] = [
  {
    title: 'Shape (statics)',
    from: ['shapes/Shape.ts#Shape'],
    usedBy: ['select', 'count', 'ask', 'create', 'update', 'upsert', 'delete', 'group-by', 'context', 'where', 'expr'], statics: SHAPE_CLASS, staticOnly: true,
    without: {
      targetClass: 'part of a declaration, see `shapes.json`',
      shape: 'the metadata, see `shapes.json`',
      defaultReadGraphs: 'applied where the query is lowered, never written to the JSON',
      typesToShapes: INTERNAL,
      id: INTERNAL,
      nodeShape: INTERNAL,
      uri: INTERNAL,
      registerByType: INTERNAL,
      mapPropertyShapes: INTERNAL,
      getSetOf: INTERNAL,
    },
  },
  {
    title: 'Select',
    from: ['queries/QueryBuilder.ts#SelectBuilder'],
    usedBy: ['select', 'count', 'ask', 'group-by', 'where'], statics: /^(Select|Query)Builder$/,
    without: {
      ...BUILDER,
      hasPendingContext: PLUMBING,
      expressionTrees: INTERNAL,
      whereExpression: INTERNAL,
      fields: PLUMBING,
    },
  },
  {
    title: 'Grouped select',
    from: ['queries/GroupedSelectBuilder.ts#GroupedSelectBuilder'],
    usedBy: ['group-by'],
    without: {...BUILDER, keys: PLUMBING},
  },
  {title: 'Grouped select: a field in `having`', from: ['queries/GroupedSelectBuilder.ts#GroupField'], usedBy: ['group-by']},
  {title: 'Count', from: ['queries/CountBuilder.ts#CountBuilder'], usedBy: ['count'], statics: /^CountBuilder$/, without: {...BUILDER, of: INTERNAL}},
  {title: 'Ask', from: ['queries/AskBuilder.ts#AskBuilder'], usedBy: ['ask'], statics: /^AskBuilder$/, without: {...BUILDER, of: INTERNAL}},
  {title: 'Create', from: ['queries/CreateBuilder.ts#CreateBuilder'], usedBy: ['create', 'values'], statics: /^CreateBuilder$/, without: BUILDER},
  {title: 'Update and upsert', from: ['queries/UpdateBuilder.ts#UpdateBuilder'], usedBy: ['update', 'upsert'], statics: /^UpdateBuilder$/, without: BUILDER},
  {
    title: 'Delete',
    from: ['queries/DeleteBuilder.ts#DeleteBuilder'],
    usedBy: ['delete'], statics: /^DeleteBuilder$/,
    without: {...BUILDER, isShapeless: PLUMBING},
  },
  {
    title: 'Triples',
    from: ['queries/TriplesBuilder.ts#TriplesBuilder'],
    usedBy: ['triples'], statics: /^TriplesBuilder$/,
    without: {then: RUNS, catch: RUNS, of: INTERNAL},
  },
  {
    title: 'Graph queries',
    from: [
      'shapes/NamedGraph.ts#NamedGraph',
      'shapes/NamedGraph.ts#OntologyGraph',
      'shapes/NamedGraph.ts#ShapesGraph',
      'shapes/NamedGraph.ts#ComponentsGraph',
      'shapes/NamedGraph.ts#DraftGraph',
      'shapes/NamedGraph.ts#GraphQueryBuilder',
      'shapes/NamedGraph.ts#GraphCreateBuilder',
      'shapes/NamedGraph.ts#GraphUpdateBuilder',
    ],
    usedBy: ['graph-queries', 'triples'], statics: /Graph$/,
    without: {
      then: RUNS,
      catch: RUNS,
      of: INTERNAL,
      start: INTERNAL,
      targetClass: 'part of a declaration, see `shapes.json`',
      storedInGraph: 'applied where the query is lowered, never written to the JSON',
      recordFields: 'a type only',
      name: 'read like any property (`graph-queries/records`)',
      contentHash: 'read like any property (`graph-queries/records`)',
      modified: 'read like any property (`graph-queries/records`)',
      sources: 'a record field, written as given (`graph-queries/create-all-fields`)',
      attributedTo: 'a record field, written as given (`graph-queries/create-all-fields`)',
      feedsHierarchy: 'a record field, written as given (`graph-queries/create-all-fields`)',
      package: 'a record field, written as given (`graph-queries/create`)',
      version: 'a record field, written as given (`graph-queries/create`)',
      packageHashes: 'a record field, written as given (`graph-queries/create-all-fields`)',
      commit: 'a record field, written as given, as `version`',
    },
  },
  {
    title: 'FieldSet',
    from: ['queries/FieldSet.ts#FieldSet'],
    usedBy: ['fieldset', 'select'], statics: /^FieldSet$/,
    without: {
      ...BUILDER,
      entries: PLUMBING,
      paths: PLUMBING,
      pathIdsOf: INTERNAL,
      labels: PLUMBING,
      shapeType: INTERNAL,
      sharedAs: INTERNAL,
      traceResponse: INTERNAL,
      parentSegments: INTERNAL,
      segmentsFromStart: INTERNAL,
      inlineFilterOf: INTERNAL,
      parentWherePath: INTERNAL,
      parentWherePathIndex: INTERNAL,
      innerLimit: INTERNAL,
      innerOffset: INTERNAL,
      innerOrderBy: INTERNAL,
      forSubSelect: INTERNAL,
      collectPropertySegments: INTERNAL,
      extractComponentFieldSet: INTERNAL,
      createFromEntries: INTERNAL,
      extractSubSelectEntriesPublic: INTERNAL,
    },
  },
  {
    title: 'Query proxy: a single node',
    from: ['queries/SelectQuery.ts#QueryBuilderObject', 'queries/SelectQuery.ts#QueryShape'],
    usedBy: ['select', 'where', 'expr', 'group-by', 'fieldset'],
    without: {
      wherePath: INTERNAL,
      sharedAs: INTERNAL,
      create: INTERNAL,
      generatePathValue: INTERNAL,
      getOriginalValue: INTERNAL,
      getPropertyStep: INTERNAL,
      getPropertyPath: INTERNAL,
      limit: 'has no effect on a path; a sub-select takes `.limit()`',
      id: 'the id of a context node, written as `@ctx` (see `context`)',
    },
  },
  {
    title: 'Query proxy: a set of nodes',
    from: ['queries/SelectQuery.ts#QueryShapeSet'],
    usedBy: ['select', 'where', 'expr'],
    without: {
      queryShapes: INTERNAL,
      create: INTERNAL,
      proxifyShapeSet: INTERNAL,
      add: INTERNAL,
      concat: INTERNAL,
      getOriginalValue: INTERNAL,
      callPropertyShapeAccessor: INTERNAL,
    },
  },
  {title: 'Query proxy: a literal', from: ['queries/SelectQuery.ts#QueryPrimitive'], usedBy: ['select', 'where', 'expr']},
  {
    title: 'Query proxy: a set of literals',
    from: ['queries/SelectQuery.ts#QueryPrimitiveSet'],
    usedBy: ['select', 'where', 'expr'],
    without: {
      contents: INTERNAL,
      add: INTERNAL,
      values: INTERNAL,
      createNew: INTERNAL,
      getPropertyStep: INTERNAL,
      getPropertyPath: INTERNAL,
    },
  },
  {
    title: 'Query proxy: `.size()`',
    from: ['queries/SelectQuery.ts#SetSize'],
    usedBy: ['select.size', 'where.size'],
    without: {getPropertyPath: INTERNAL, countExpression: INTERNAL},
  },
  {title: 'Quantifiers', from: ['expressions/ExpressionNode.ts#ExistsCondition'], usedBy: ['where.quantifier'], without: {chain: INTERNAL}},
  {title: 'Expressions: any value', from: ['expressions/ExpressionMethods.ts#BaseExpressionMethods'], usedBy: ['expr', 'where']},
  {title: 'Expressions: numbers', from: ['expressions/ExpressionMethods.ts#NumericExpressionMethods'], usedBy: ['expr', 'where.compare']},
  {title: 'Expressions: strings', from: ['expressions/ExpressionMethods.ts#StringExpressionMethods'], usedBy: ['expr', 'where.compare']},
  {title: 'Expressions: dates', from: ['expressions/ExpressionMethods.ts#DateExpressionMethods'], usedBy: ['expr', 'where.compare']},
  {title: 'Expressions: booleans', from: ['expressions/ExpressionMethods.ts#BooleanExpressionMethods'], usedBy: ['expr', 'where.logic']},
  {title: 'Expressions: aggregates', from: ['expressions/ExpressionMethods.ts#AggregateMethods'], usedBy: ['expr.aggregates', 'group-by']},
  {
    title: 'Expressions: arithmetic on an aggregate',
    from: ['expressions/ExpressionNode.ts#AggregateExpression'],
    usedBy: ['expr.aggregates', 'group-by'],
  },
  {title: 'Expressions: the value they are called on', from: ['expressions/ExpressionNode.ts#ExpressionNode'], usedBy: ['expr', 'where', 'group-by'], through: EXPRESSION_METHODS},
  {title: '`Expr` functions', from: ['expressions/Expr.ts#Expr'], usedBy: ['expr'], statics: /^Expr$/, staticOnly: true},
  {
    title: 'Options of a shape',
    from: ['utils/Package.ts#ShapeConfig'],
    usedBy: 'shapes',
  },
  {
    title: 'Options of a property',
    from: [
      'shapes/SHACL.ts#PropertyShapeConfig',
      'shapes/SHACL.ts#LiteralPropertyShapeConfig',
      'shapes/SHACL.ts#ObjectPropertyShapeConfig',
    ],
    usedBy: 'shapes',
  },
  {
    title: 'Registry: finding shapes',
    from: ['utils/ShapeClass.ts'],
    usedBy: ['registry'],
    without: {
      withShapeCatalog: CATALOG,
      outsideShapeCatalog: CATALOG,
      getActiveShapeCatalog: CATALOG,
      catalogOf: CATALOG,
      attachCatalog: CATALOG,
      shapeCatalogKey: CATALOG,
      captureCatalog: CATALOG,
      assertNoActiveCatalog: CATALOG,
      getShapeRegistryInstanceCount: INTERNAL,
      getRegistryVersion: INTERNAL,
      registerNodeShape: 'part of a declaration',
      addNodeShapeToShapeClass: 'part of a declaration',
      getOrCreateShapeAdapter: ADAPTER,
      resolveShapeConstructor: ADAPTER,
      getQueryShapeClass: ADAPTER,
      getRegisteredShapeClass: 'as `getShapeClass`, past a catalog',
      getSubShapesClasses: 'as `getSubShapes`, in an order that depends on the sort of the runtime',
      getSuperShapesClasses: 'as `getSuperShapes`, in an order that depends on the sort of the runtime',
      getPropertyShapeByLabel: 'as `getPropertyShape`',
      hasSuperClass: 'as `isSubShapeOf`',
      hasSubClass: 'as `isSubShapeOf`, the other way round',
      getLeastSpecificShapeClasses: INTERNAL,
      getMostSpecificSubShapes: INTERNAL,
    },
  },
  {
    title: 'Registry: the properties of a shape',
    from: ['shapes/nodeShapeData.ts'],
    usedBy: ['registry'],
    without: {
      createNodeShapeData: 'part of a declaration',
      createPropertyShapeData: 'part of a declaration',
      addPropertyShape: 'part of a declaration',
      clonePropertyShape: 'part of a declaration',
      findPropertyShapeById: INTERNAL,
      propertyLabelOf: INTERNAL,
      nodeTypePropertyShape: 'the property behind `$type`, see SPEC section 2',
      getQueryPropertyShape: 'as `getPropertyShape`, and `$type`; every path of the `dsl` layer uses it',
      nodeShapeEquals: INTERNAL,
      propertyShapeToResult: INTERNAL,
      matchedShapeOf: ACCESS_CHECK,
      matchPropertyShape: INTERNAL,
      knownNodeStep: INTERNAL,
      knownNodeStepOf: ACCESS_CHECK,
    },
  },
  {
    title: 'Query extensions',
    from: ['extensions/queryExtensions.ts'],
    usedBy: ['extensions'],
    without: {
      queryExtensionNames: INTERNAL,
      isQueryExtension: INTERNAL,
      extensionOfCall: INTERNAL,
      extensionDatatype: INTERNAL,
      assertExtensionCall: 'what a reader does with an unknown function, see `catalogs.decode/unknown-extension`',
      typedLiteralValue: 'what a result holds, see SPEC section 26',
    },
  },
  {title: 'Shapes to Turtle', from: ['shapes/shapesToTurtle.ts'], usedBy: ['turtle', 'registry.packages']},
  {title: 'Shapes to Turtle: options', from: ['shapes/shapesToTurtle.ts#ShapesToTurtleOptions'], usedBy: ['turtle'], options: true},
  {
    title: 'Shape sync',
    from: ['shapes/syncShapes.ts'],
    usedBy: ['shape-sync', 'shape-hash'],
    without: {
      buildPropertyShapeData: 'the property part of `buildNodeShapeData`',
      readStoredHashes: 'the first read of every sync',
    },
  },
  {
    title: 'Shape sync: options',
    from: ['shapes/syncShapes.ts#SyncShapesOptions', 'shapes/syncShapes.ts#SyncShapeOptions'],
    usedBy: ['shape-sync'],
    options: true,
  },
];

const inFeatures = (id: string, features: string[]): boolean => {
  const feature = id.slice(0, id.indexOf('/'));
  return features.some((prefix) => feature === prefix || feature.startsWith(prefix));
};

/** Where a declaration ends up, and the files that declare. */
const SHAPE_SOURCES = {
  '`shapes.json`': ['src/test-helpers/query-fixtures.ts', 'src/test-helpers/wire-contract/shapes.ts'],
  '`shapes-layer.json`': ['src/test-helpers/wire-contract/moreShapes.ts'],
};

export function coverageOf(results: {id: string; ts: string; error?: unknown}[]): CoverageRow[] {
  const calls = readInstanceCalls('src/test-helpers/wire-contract/cases');
  const shapeTexts = Object.entries(SHAPE_SOURCES).map(([file, paths]) => [file, paths.map((path) => readSource(path)).join('\n')] as const);
  return SURFACES.flatMap(({title, from, usedBy, statics, staticOnly, options, through = [], without = {}}) => {
    const members = new Set(
      from.flatMap((ref) => {
        const [path, declaration] = ref.split('#');
        return declaration ? readMembers(`src/${path}`, declaration) : readFunctions(`src/${path}`);
      }),
    );
    const isFunction = from.every((ref) => !ref.includes('#'));
    for (const name of Object.keys(without)) {
      if (!members.has(name) && without !== BUILDER && !(name in BUILDER)) {
        throw new Error(`surface.ts excuses ${title}.${name}, which core no longer has.`);
      }
    }
    return [...members].map((member): CoverageRow => {
      if (without[member]) return {surface: title, member, without: without[member]};
      if (usedBy === 'shapes') {
        const declared = shapeTexts.find(([, text]) => new RegExp(`\\b${member}[:,]`).test(text));
        return {surface: title, member, cases: declared ? [declared[0]] : []};
      }
      const name = member.replace('$', '\\$');
      const uses = (id: string, ts: string): boolean => {
        if (options) return new RegExp(`\\b${name}:`).test(ts);
        if (isFunction) return new RegExp(`\\b${name}\\b\\s*[(<]`).test(ts);
        if (statics && [...ts.matchAll(new RegExp(`\\b([A-Z]\\w*)(?: as any\\))?\\s*\\.${name}\\b\\s*[(<]`, 'g'))].some(([, cls]) => statics.test(cls))) return true;
        // The same name on two types is told apart by the type that declares it.
        const declared = [...from, ...through];
        return !staticOnly && calls.get(id).some((call) => call.name === member && call.owners.some((owner) => declared.includes(owner)));
      };
      const using = results.filter(({id, ts}) => inFeatures(id, usedBy) && uses(id, ts));
      const written = using.filter(({error}) => error === undefined);
      const refused = written.length === 0 && using.length > 0;
      return {surface: title, member, cases: (refused ? using : written).map(({id}) => id), ...(refused && {refused})};
    });
  });
}

export function coverageMarkdown(rows: CoverageRow[]): string {
  const titles = [...new Set(rows.map((row) => row.surface))];
  const describe = ({cases, refused, without}: CoverageRow): string => {
    if (without) return `none: ${without}`;
    const shown = cases.slice(0, 3).map((id) => (id.startsWith('`') ? id : `\`${id}\``)).join(', ');
    return `${refused ? 'refused: ' : ''}${shown}${cases.length > 3 ? ` and ${cases.length - 3} more` : ''}`;
  };
  return [
    '# Coverage',
    'Generated from core by `npm run contract:update`; do not edit. Every public member of the TypeScript DSL and of its shape functions, and the cases that use it. The contract test of core fails when a member is neither used nor excused.',
    ...titles.flatMap((title) => [
      `## ${title}`,
      ['| Member | Cases |', '| --- | --- |', ...rows.filter((row) => row.surface === title).map((row) => `| \`${row.member}\` | ${describe(row)} |`)].join('\n'),
    ]),
  ].join('\n\n') + '\n';
}
