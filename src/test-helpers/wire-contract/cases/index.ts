import {declarationFeatures} from './declarations';
import {expressionFeatures} from './expressions';
import {fixtureFeatures, fixtureSources} from './fixtures';
import {fieldSetFeatures} from './fieldset';
import {mutationFeatures} from './mutations';
import {readFeatures} from './reads';
import {selectFeatures} from './select';
import {valueFeatures} from './values';
import {whereFeatures} from './where';
import type {FeatureDefinition} from '../define';
import {readCaseSources} from '../source';

export interface CaseFile {
  features: FeatureDefinition[];
  /** `<feature id>/<case id>` → the query's source text. */
  sources: () => Map<string, string>;
}

const caseFile = (name: string, features: FeatureDefinition[]): CaseFile => ({
  features,
  sources: () => readCaseSources(`src/test-helpers/wire-contract/cases/${name}`),
});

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
  {features: fixtureFeatures, sources: fixtureSources},
];
