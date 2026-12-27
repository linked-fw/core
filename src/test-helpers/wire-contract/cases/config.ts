/** The `config` layer. */
import {graphs} from '../../../ontologies/graphs';
import type {ConfigCaseDefinition} from '../config';
import {type DataFeature, dataFeature} from '../define';

const REMOTE = '@_linked/server/shapes/quadstores/RemoteDataset';
const ENV = {STORE_URL: 'https://data.example.org', STORE_TOKEN: 'secret-1', EMPTY: '', DB2_URL: 'https://db2.example.org'};

const file = (id: string, title: string, content: unknown, extra: {env?: Record<string, string>; note?: string} = {}): ConfigCaseDefinition =>
  ({id, title, file: content, ...extra});
/** One store with this `config`, and the variables of `ENV`. */
const config = (id: string, title: string, value: unknown, note?: string): ConfigCaseDefinition =>
  file(id, title, {datasets: {main: {store: REMOTE, config: value}}}, {env: ENV, ...(note && {note})});
const targets = (id: string, title: string, env: Record<string, string>): ConfigCaseDefinition => ({id, title, targets: true, env});

export const configFeatures: DataFeature<ConfigCaseDefinition>[] = [
  dataFeature('config.file', 'The file that names the stores', [
    file('one', 'one store', {datasets: {main: {store: REMOTE, config: {url: 'https://data.example.org', token: 'x'}}}}),
    file('several', 'several stores, in their order', {datasets: {main: {store: REMOTE, config: {}}, archive: {store: 'my-app/stores/ArchiveStore', config: {path: './archive'}}}}),
    file('no-stores', 'no store at all', {datasets: {}}),
    file('without-config', 'a store without `config` gets an empty one', {datasets: {main: {store: REMOTE}}}),
    file('other-keys', 'other sections and other keys of a store stay', {version: 2, files: {path: './uploads'}, datasets: {main: {store: REMOTE, config: {}, label: 'Main'}}}),
    file('any-config', '`config` is the business of the store: any JSON stays', {datasets: {main: {store: REMOTE, config: {retries: 3, ratio: 0.5, strict: false, none: null, list: [1, 'a', {b: []}]}}}}),
    file('comments', 'a key that starts with `_` is a comment, at every depth', {
      _note: 'top', datasets: {_old: 'no store, yet accepted', main: {_why: 'x', store: REMOTE, config: {_c: 1, url: 'u', nested: {_d: 2, e: 3}, list: [{_f: 4, g: 5}]}}},
    }),
    file('comment-variable', 'a variable in a comment is not read', {_note: '${MISSING}', datasets: {main: {store: REMOTE, config: {_token: '${MISSING}'}}}}),
  ]),
  dataFeature('config.variables', 'Variables of the environment in a text', [
    config('variable', 'a variable', {url: '${STORE_URL}', token: '${STORE_TOKEN}'}),
    config('within', 'within a text, and several in one', {url: '${STORE_URL}/a/${DB2_URL}'}),
    config('default', 'a default for a variable that is not set', {url: '${MISSING:-http://localhost:3000}'}),
    config('default-unused', 'the variable goes before the default', {url: '${STORE_URL:-http://localhost:3000}'}),
    config('empty', 'an empty variable is as one that is not set', {token: '${EMPTY:-none}'}),
    config('empty-default', 'an empty default', {token: '${MISSING:-}'}),
    config('default-characters', 'a default holds anything but `}`', {url: '${MISSING:-a:-b ${x}', other: '${MISSING:-$1}'}),
    config('missing', 'not set and no default', {token: '${MISSING}'}),
    config('missing-empty', 'empty and no default', {token: '${EMPTY}'}),
    config('not-a-variable', 'what does not look like one stays', {a: '${lower}', b: '$STORE_URL', c: '${STORE-URL}', d: '${STORE_URL', e: '${}', f: '${STORE_URL:default}', g: '${ STORE_URL }'}),
    config('once', 'a value is not read again', {token: '${A}'}, 'The value of `A` is `${STORE_TOKEN}`.'),
    config('not-in-keys', 'only in values, not in keys', {'${STORE_URL}': 'x'}),
    config('in-lists', 'in lists and nested objects', {hosts: ['${STORE_URL}', {url: '${DB2_URL}'}]}),
    file('in-store', 'in the name of the store and in other sections', {name: '${STORE_TOKEN}', datasets: {main: {store: '${STORE_CLASS}'}}}, {env: {...ENV, STORE_CLASS: REMOTE}}),
  ].map((entry) => (entry.id === 'once' ? {...entry, env: {...ENV, A: '${STORE_TOKEN}'}} : entry))),
  dataFeature('config.refused', 'A file that is refused', [
    file('null', 'nothing', null),
    file('list', 'a list', []),
    file('text', 'a text', 'datasets'),
    file('no-datasets', 'no `datasets`', {}),
    file('datasets-list', '`datasets` is a list', {datasets: [{store: REMOTE}]}),
    file('datasets-null', '`datasets` is `null`', {datasets: null}),
    file('store-text', 'a store that is a text', {datasets: {main: REMOTE}}),
    file('store-list', 'a store that is a list', {datasets: {main: []}}),
    file('no-store', 'no `store`', {datasets: {main: {config: {}}}}),
    file('empty-store', 'an empty `store`', {datasets: {main: {store: ''}}}),
    file('store-number', '`store` is no text', {datasets: {main: {store: 1}}}),
    file('config-text', '`config` is a text', {datasets: {main: {store: REMOTE, config: 'x'}}}),
    file('config-list', '`config` is a list', {datasets: {main: {store: REMOTE, config: []}}}),
    file('config-null', '`config` is `null`: core lets it through', {datasets: {main: {store: REMOTE, config: null}}}, {note: 'An oversight of core. A library may refuse it, or take it as an empty object.'}),
    file('second', 'the first wrong store is named', {datasets: {main: {store: REMOTE}, other: {store: ''}, third: null}}),
    file('variable-first', 'variables are read before the file is checked', {datasets: [], name: '${MISSING}'}),
  ]),
  dataFeature('config.graph-targets', 'Where ontologies and shapes go: `LINKED_ONTOLOGY_GRAPH` and `LINKED_SHAPE_GRAPH`', [
    targets('unset', 'not set: nothing stated, so `package` for both', {}),
    targets('empty', 'empty is not set', {LINKED_ONTOLOGY_GRAPH: '', LINKED_SHAPE_GRAPH: ''}),
    targets('package', '`package`', {LINKED_ONTOLOGY_GRAPH: 'package', LINKED_SHAPE_GRAPH: 'package'}),
    targets('default', '`default`', {LINKED_ONTOLOGY_GRAPH: 'default', LINKED_SHAPE_GRAPH: 'default'}),
    targets('shared', 'the IRI of one shared graph', {LINKED_ONTOLOGY_GRAPH: 'https://example.org/graph/ontology', LINKED_SHAPE_GRAPH: 'urn:graph:shapes'}),
    targets('one', 'only one of them', {LINKED_SHAPE_GRAPH: 'default'}),
    targets('both-default', 'both `default` is no clash', {LINKED_ONTOLOGY_GRAPH: 'default', LINKED_SHAPE_GRAPH: 'default'}),
    targets('same', 'one shared graph for both', {LINKED_ONTOLOGY_GRAPH: 'urn:graph:all', LINKED_SHAPE_GRAPH: 'urn:graph:all'}),
    targets('word', 'another word', {LINKED_ONTOLOGY_GRAPH: 'shared'}),
    targets('case', 'the words are lower case', {LINKED_ONTOLOGY_GRAPH: 'Package'}),
    targets('space', 'an IRI with a space', {LINKED_SHAPE_GRAPH: 'https://example.org/a b'}),
    targets('portable', 'a portable graph name', {LINKED_ONTOLOGY_GRAPH: graphs.allOntologies}),
    targets('store-name', 'a name of a store itself', {LINKED_ONTOLOGY_GRAPH: 'urn:x-arq:UnionGraph'}),
    targets('package-graph', 'the own graph of a package', {LINKED_SHAPE_GRAPH: 'https://linked.cm/pkg/core/graph/shapes'}),
  ]),
];
