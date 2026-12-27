/** What the case files share: node references, a preloadable component, and the contract's shapes. */
import {defineServerContext} from '../../../queries/serverContext';
import {Person, tmpEntityBase} from '../../query-fixtures';

/** A node of the fixture data: `entity('p1')` is `{id: 'linked://tmp/entities/p1'}`. */
export const entity = (name: string) => ({id: `${tmpEntityBase}${name}`});

/** What a UI component that declares its own query looks like to `preloadFor` / `preload`. */
/** A context whose value only the server knows. */
export const account = defineServerContext('account', Person);

export const PersonCard = {query: Person.select((p) => ({name: p.name, hobby: p.hobby}))};

/** For a case whose steps replace each other in core. */
export const RESULTING_QUERY =
  'A library whose steps do not replace each other writes the query that results; see "Where a case is silent" in the README.';

export {Person, Employee, Pet, Dog, Metric, PathNode} from '../../query-fixtures';
export {
  field,
  Topic,
  Section,
  Entry,
  Article,
  PressReleaseShape,
  Route,
  Notice,
  Booking,
  CODE,
  Span,
  Part,
  linkedShape,
  FIELD_PACKAGE,
  ACME_PACKAGE,
} from '../shapes';
