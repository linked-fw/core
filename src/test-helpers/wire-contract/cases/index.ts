import {declarationFeatures} from './declarations';
import {expressionFeatures} from './expressions';
import {fixtureFeatures, fixtureSources} from './fixtures';
import {fieldSetFeatures} from './fieldset';
import {mutationFeatures} from './mutations';
import {readFeatures} from './reads';
import {registryFeatures} from './registry';
import {extensionFeatures} from './extensions';
import {selectFeatures} from './select';
import {syncFeatures} from './sync';
import {turtleFeatures} from './turtle';
import {valueFeatures} from './values';
import {whereFeatures} from './where';
import type {FeatureDefinition} from '../define';
import type {LayerFeature} from '../shapesLayer';
import {readCaseSources} from '../source';

export interface CaseFile<Feature = FeatureDefinition> {
  /** The file its cases are in, for messages. */
  path: string;
  features: Feature[];
  /** `<feature id>/<case id>` → the query's source text. */
  sources: () => Map<string, string>;
}

const caseFile = <Feature>(name: string, features: Feature[]): CaseFile<Feature> => {
  const path = `src/test-helpers/wire-contract/cases/${name}`;
  return {path, features, sources: () => readCaseSources(path)};
};

/** The features of the `dsl` layer, in contract order. */
export const dslCaseFiles: CaseFile[] = [
  caseFile('declarations.ts', declarationFeatures),
  caseFile('select.ts', selectFeatures),
  caseFile('where.ts', whereFeatures),
  caseFile('expressions.ts', expressionFeatures),
  caseFile('values.ts', valueFeatures),
  caseFile('mutations.ts', mutationFeatures),
  caseFile('reads.ts', readFeatures),
  caseFile('fieldset.ts', fieldSetFeatures),
  caseFile('extensions.ts', extensionFeatures),
  {path: 'src/test-helpers/query-fixtures.ts', features: fixtureFeatures, sources: fixtureSources},
];

/** The features of the `shapes` layer, in contract order. */
export const shapesCaseFiles: CaseFile<LayerFeature>[] = [
  caseFile('registry.ts', registryFeatures),
  caseFile('turtle.ts', turtleFeatures),
  caseFile('sync.ts', syncFeatures),
];
