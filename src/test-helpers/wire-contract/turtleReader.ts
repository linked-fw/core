/** The `turtle` layer: ontology data read from Turtle, as the ontology sync sends it. */
import {hierarchyFromTurtle, type HierarchyTriple, nTriplesFromTurtle} from '../../ontology/hierarchy';
import {ontologyGraphHash} from '../../ontology/syncOntologies';

export interface TurtleCaseDefinition {
  id: string;
  title: string;
  files: string[];
  note?: string;
}

export interface TurtleCaseResult extends TurtleCaseDefinition {
  /** The hash of the files, which their text alone decides. */
  hash: string;
  /** One line per triple. */
  nTriples?: string;
  /** What `rdfs:subClassOf` says between two IRIs. */
  subClassOf?: HierarchyTriple[];
  refused?: true;
}

/** Core numbers nodes without a label over the whole process; here they are numbered in the order of the text. */
export function numbered(nTriples: string): string {
  const labels = new Map<string, string>();
  return nTriples.replace(/^_:\S+|(?<=^\S+ \S+ )_:\S+(?= \.$)/gm, (label) => {
    if (!labels.has(label)) labels.set(label, `_:b${labels.size}`);
    return labels.get(label);
  });
}

export async function runTurtleCase(id: string, definition: TurtleCaseDefinition): Promise<TurtleCaseResult> {
  const {title, files, note} = definition;
  const given = {id, title, files, hash: ontologyGraphHash(files)};
  try {
    const nTriples = numbered(await nTriplesFromTurtle(files));
    return {...given, nTriples, subClassOf: await hierarchyFromTurtle(files), ...(note && {note})};
  } catch {
    // The text of the error is the parser's.
    return {...given, refused: true, ...(note && {note})};
  }
}
