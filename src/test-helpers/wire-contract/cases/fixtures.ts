import {setQueryContext} from '../../../queries/QueryContext';
import {countFactories, existsFactories, queryFactories} from '../../query-fixtures';
import {feature, sent, wire, type CaseDefinition} from '../define';
import {readFactorySources} from '../source';
import {entity, Person} from './common';

const FIXTURES = 'src/test-helpers/query-fixtures.ts';

/** `selectByIdReference` → `select-by-id-reference`. */
const kebab = (name: string): string => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

const title = (name: string): string => kebab(name).replace(/-/g, ' ');

const withUser = (build: () => unknown) => () => {
  setQueryContext('user', entity('p3'), Person);
  return build();
};

const CONTEXT_NOTE = 'Runs after `setQueryContext(\'user\', entity(\'p3\'), Person)`.';

type Factories = Record<string, () => unknown>;

function casesOf(declaration: string, factories: Factories, mode: typeof wire | typeof sent): CaseDefinition[] {
  const sources = readFactorySources(FIXTURES, declaration);
  return Object.entries(factories).map(([name, build]) =>
    // One that is sent has no value for it: `exec()` would fill it in.
    mode === wire && sources.get(name).includes('getQueryContext')
      ? mode(kebab(name), title(name), withUser(build) as () => Promise<unknown>, CONTEXT_NOTE)
      : mode(kebab(name), title(name), build as () => Promise<unknown>),
  );
}

/** The queries core's own suites run (golden JSON, SPARQL and live stores), one case each. */
export const fixtureFeatures = [
  feature('fixtures.queries', 'The queries of core\'s own test suites', casesOf('queryFactories', queryFactories, wire)),
  feature('fixtures.counts', 'The counts of core\'s own test suites', casesOf('countFactories', countFactories, sent)),
  feature('fixtures.asks', 'The asks of core\'s own test suites', casesOf('existsFactories', existsFactories, sent)),
];

/** `<feature id>/<case id>` → the query's source text. */
export function fixtureSources(): Map<string, string> {
  const collections = {
    'fixtures.queries': 'queryFactories',
    'fixtures.counts': 'countFactories',
    'fixtures.asks': 'existsFactories',
  };
  return new Map(
    Object.entries(collections).flatMap(([id, declaration]) =>
      [...readFactorySources(FIXTURES, declaration)].map(([name, text]): [string, string] => [`${id}/${kebab(name)}`, text]),
    ),
  );
}
