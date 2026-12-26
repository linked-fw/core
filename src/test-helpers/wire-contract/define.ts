/**
 * How the cases of the wire contract are written: `feature(id, title, [wire(…), sent(…), refused(…)])`.
 * The arrow function of a case is the query; the generator runs it for the JSON and reads its source
 * text for the human-readable `ts` (see `source.ts`), so the two cannot differ.
 */
export type CaseMode = 'wire' | 'sent' | 'refused';

export interface CaseDefinition {
  mode: CaseMode;
  id: string;
  title: string;
  run: () => unknown;
  note?: string;
  untyped?: true;
}

export interface FeatureDefinition {
  id: string;
  title: string;
  cases: CaseDefinition[];
  /** `ShapeName` or `ShapeName.label`: the entries of `shapes.json` that show the feature. */
  shapes?: string[];
}

export function feature(
  id: string,
  title: string,
  cases: CaseDefinition[],
  shapes?: string[],
): FeatureDefinition {
  return {id, title, cases, shapes};
}

/** A query (or a plain envelope) whose `toJSON()` is the expected output. */
export const wire = (id: string, title: string, run: () => unknown, note?: string): CaseDefinition => ({
  mode: 'wire',
  id,
  title,
  run,
  note,
});

/** The same call, which a library of a typed language may leave out: only a value without a type of its own can be given so. */
export const untyped = (definition: CaseDefinition): CaseDefinition => ({...definition, untyped: true});

/** A terminal call (`.exists()`, `.count()`, `.exec()`): the expected output is the envelope it sends. */
export const sent = (id: string, title: string, run: () => PromiseLike<unknown>, note?: string): CaseDefinition => ({
  mode: 'sent',
  id,
  title,
  run,
  note,
});

/** Input core refuses: while the query is built, when it is serialized, or before it is sent. */
export const refused = (id: string, title: string, run: () => unknown, note?: string): CaseDefinition => ({
  mode: 'refused',
  id,
  title,
  run,
  note,
});

/** A feature whose cases are data and not calls: they name a query of the `dsl` layer by its id. */
export interface DataFeature<Case extends {id: string}> {
  id: string;
  title: string;
  cases: Case[];
}

export const dataFeature = <Case extends {id: string}>(id: string, title: string, cases: Case[]): DataFeature<Case> => ({id, title, cases});
