/** What the case files share: node references, a preloadable component, and the contract's shapes. */
import {Person, tmpEntityBase} from '../../query-fixtures';

/** A node of the fixture data: `entity('p1')` is `{id: 'linked://tmp/entities/p1'}`. */
export const entity = (name: string) => ({id: `${tmpEntityBase}${name}`});

/** What a UI component that declares its own query looks like to `preloadFor` / `preload`. */
export const PersonCard = {query: Person.select((p) => ({name: p.name, hobby: p.hobby}))};

export {Person, Employee, Pet, Dog, Metric, PathNode} from '../../query-fixtures';
export {
  field,
  Topic,
  Section,
  Entry,
  Article,
  PressReleaseShape,
  Route,
  Part,
  linkedShape,
  FIELD_PACKAGE,
  ACME_PACKAGE,
} from '../shapes';
