/** The `catalogs` layer: queries on shapes given while the program runs, beside those it declares. */
import {fromJSON} from '../../queries/fromJSON';
import {CreateBuilder} from '../../queries/CreateBuilder';
import {DeleteBuilder} from '../../queries/DeleteBuilder';
import {SelectBuilder} from '../../queries/QueryBuilder';
import {UpdateBuilder} from '../../queries/UpdateBuilder';
import {getUniquePropertyShapes} from '../../shapes/nodeShapeData';
import type {NodeShapeWire} from '../../shapes/nodeShapeWire';
import {LinkedStorage} from '../../utils/LinkedStorage';
import {ShapeCatalog} from '../../utils/ShapeCatalog';
import {
  getActiveShapeCatalog,
  getAllNodeShapes,
  getNodeShape,
  registerNodeShape,
  withShapeCatalog,
} from '../../utils/ShapeClass';
import {type KeptError, keptError} from './errors';
import {allBuiltInShapes, layerFixtures, withRegistered} from './shapesLayer';

const classOf = (iri: string) => [...allBuiltInShapes, ...layerFixtures].find((shape) => shape.shape.id === iri);

export type CatalogStep = {
  /** The catalog the step runs in; `null` for the registered shapes. */
  in: string | null;
} & (
  | {do: 'shapes' | 'active'}
  | {do: 'shape'; shape: string}
  | {do: 'register'; shape: string}
  | {do: 'nest'; steps: CatalogStep[]}
  | ({
      /** Where the query is turned into JSON or sent, when that is another catalog than `in`. */
      then?: string | null;
      send?: true;
    } & (
      | {do: 'select' | 'count' | 'ask'; shape: string; fields?: string[]; where?: {path: string; equals: string}; for?: string; from?: number}
      | {do: 'create' | 'update'; shape: string; data: Record<string, unknown>; for?: string}
      | {do: 'delete'; shape: string; ids: string[]}
      /** `with`: the catalog given to the decoder; left out, the one the step runs in. */
      | {do: 'decode'; wire: string; with?: string | null}
      /** The query of an earlier step (counted from 0) goes on with this many rows. */
      | {do: 'limit'; from: number; limit: number}
    ))
);

export interface CatalogCaseDefinition {
  id: string;
  title: string;
  catalogs: Record<string, NodeShapeWire[]>;
  steps: CatalogStep[];
  /** The store of the registered shapes with these IRIs; all others go to the default one. */
  pinned?: Record<string, string>;
  note?: string;
}

type CatalogStepResult = CatalogStep & {
  value?: unknown;
  wire?: string;
  /** What is written again, when that is not `wire`. */
  reencoded?: string;
  store?: string;
  error?: KeptError;
};

export interface CatalogCaseResult extends Omit<CatalogCaseDefinition, 'steps'> {
  steps: CatalogStepResult[];
}

/** What a dotted path of labels leads to. */
const valueAt = (node: any, path: string): any => path.split('.').reduce((at, label) => at[label], node);

class CatalogRun {
  private readonly catalogs: Record<string, ShapeCatalog>;
  /** By the place of the step that made them. */
  private readonly queries: any[] = [];
  private place = 0;
  private received: {store: string; wire: string}[] = [];

  constructor(private readonly definition: CatalogCaseDefinition) {
    this.catalogs = Object.fromEntries(
      Object.entries(definition.catalogs).map(([name, shapes]) => [name, ShapeCatalog.from(shapes, {name})]),
    );
  }

  /** A store that keeps what it is sent. It must be called outside every catalog. */
  store(name: string): never {
    const receive = (answer: unknown) => async (query: {toJSON(): unknown}) => {
      if (getActiveShapeCatalog()) throw new Error('A store was called inside a catalog.');
      this.received.push({store: name, wire: JSON.stringify(query.toJSON())});
      return answer;
    };
    const store = {
      id: name,
      supports: ['ask'],
      readQuery: receive([]),
      createQuery: receive({id: 'urn:x'}),
      updateQuery: receive({id: 'urn:x'}),
      deleteQuery: receive({deleted: [], count: 0}),
    };
    return store as never;
  }

  private catalog(name: string | null | undefined): ShapeCatalog | undefined {
    if (name === null || name === undefined) return undefined;
    if (!this.catalogs[name]) throw new Error(`There is no catalog ${name}.`);
    return this.catalogs[name];
  }

  private build(step: CatalogStep): any {
    switch (step.do) {
      case 'select':
      case 'count':
      case 'ask': {
        let query: any = SelectBuilder.from(step.shape);
        if (step.fields) query = query.select((node: any) => step.fields.map((path) => valueAt(node, path)));
        if (step.where) {
          const {path, equals} = step.where;
          query = query.where((node: any) => valueAt(node, path).equals(equals));
        }
        if (step.for) query = query.for(step.for);
        return step.do === 'count' ? query.toCount() : query;
      }
      case 'create':
        return CreateBuilder.from(step.shape).set(step.data as never);
      case 'update':
        return UpdateBuilder.from(step.shape).set(step.data as never).for(step.for);
      case 'delete':
        return DeleteBuilder.from(step.shape, step.ids);
      case 'decode':
        return 'with' in step ? fromJSON(JSON.parse(step.wire), {catalog: this.catalog(step.with)}) : fromJSON(JSON.parse(step.wire));
      case 'limit':
        return this.queries[step.from].limit(step.limit);
      default:
        throw new Error('This step makes no query.');
    }
  }

  private async outcome(step: CatalogStep): Promise<Partial<CatalogStepResult>> {
    const scope = this.catalog(step.in);
    switch (step.do) {
      case 'shapes':
        return {value: withShapeCatalog(scope, () => [...getAllNodeShapes().keys()])};
      case 'active':
        return {value: withShapeCatalog(scope, () => getActiveShapeCatalog()?.name ?? null)};
      case 'shape':
        return {
          value: withShapeCatalog(scope, () => {
            const shape = getNodeShape(step.shape);
            return shape ? Object.fromEntries(getUniquePropertyShapes(shape).map(({label, id}) => [label, id])) : null;
          }),
        };
      case 'register':
        withShapeCatalog(scope, () => registerNodeShape({id: step.shape, propertyShapes: []}));
        return {};
      case 'nest':
        return {steps: withShapeCatalog(scope, () => step.steps.map((inner) => this.immediate(inner)))} as Partial<CatalogStepResult>;
      default: {
        const query = withShapeCatalog(scope, () => this.build(step));
        this.queries[this.place] = query;
        const later = this.catalog(step.then);
        if (!step.send) return {wire: withShapeCatalog(later, () => JSON.stringify(query.toJSON()))};
        this.received = [];
        let sending: Promise<unknown>;
        withShapeCatalog(later, () => {
          sending = query.exec();
        });
        await sending;
        const [message, ...more] = this.received;
        if (more.length > 0) throw new Error('One query was sent more than once.');
        return message;
      }
    }
  }

  /** A step inside another one: what is active there, or a query built and encoded there. */
  private immediate(step: CatalogStep): CatalogStepResult {
    if (step.do === 'active') return {...step, value: withShapeCatalog(this.catalog(step.in), () => getActiveShapeCatalog()?.name ?? null)};
    const query = withShapeCatalog(this.catalog(step.in), () => this.build(step));
    return {...step, wire: JSON.stringify(query.toJSON())};
  }

  async step(step: CatalogStep): Promise<CatalogStepResult> {
    const result = await this.outcome(step)
      .catch((error: Error) => ({error: keptError(error)}) as Partial<CatalogStepResult>)
      .finally(() => this.place++);
    if (step.do === 'decode' && 'wire' in result && result.wire !== step.wire) return {...step, reencoded: result.wire};
    return {...step, ...result} as CatalogStepResult;
  }
}

/** Changes the process's router: install the recorder again afterwards. */
export async function runCatalogCase(id: string, definition: CatalogCaseDefinition): Promise<CatalogCaseResult> {
  const {title, catalogs, pinned, note} = definition;
  return withRegistered(layerFixtures, async () => {
    LinkedStorage.getShapeToDatasetMap().clear();
    const {warn} = console;
    console.warn = () => {};
    try {
      const run = new CatalogRun(definition);
      LinkedStorage.setDefaultDataset(run.store('default'));
      for (const [iri, store] of Object.entries(pinned ?? {})) LinkedStorage.setDatasetForShapes(run.store(store), [classOf(iri)]);
      const steps: CatalogStepResult[] = [];
      for (const step of definition.steps) steps.push(await run.step(step));
      return {id, title, catalogs, ...(pinned && {pinned}), steps, ...(note && {note})};
    } finally {
      console.warn = warn;
      LinkedStorage.getShapeToDatasetMap().clear();
      LinkedStorage.setDefaultDataset(undefined);
    }
  });
}
