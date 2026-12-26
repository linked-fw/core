/** The hash of a shape, and what a shape sync sends. */
import type {IDataset} from '../../../interfaces/IDataset';
import {rdfList} from '../../../shapes/List';
import {fromWire} from '../../../shapes/nodeShapeWire';
import {PathNode} from '../../../shapes/PathNode';
import {Shape} from '../../../shapes/Shape';
import {buildNodeShapeData, syncShape, syncShapes} from '../../../shapes/syncShapes';
import {Person} from '../../query-fixtures';
import {Awake, Blank, Clash, Crate, Dormant, Extended, HalfSealed, NativeTypes, Patterns, Reopened, Resealed, Restated, Sealed, Sparse, SubTopic, Translated, Unsealed} from '../moreShapes';
import {Article, Part, Route, Section, Topic} from '../shapes';
import {allBuiltInShapes, createDataOf, fails, hashes, layerFixtures, feature, type LayerFeature, syncs, upToDate} from '../shapesLayer';

const OTHER_HASH = '0'.repeat(64);
const T = 'https://example.org/T';
const builtInRows = () => allBuiltInShapes.map(upToDate);
const cls = (shape: unknown) => shape as typeof Shape;
const only = (...shapes: unknown[]) => ({registered: shapes.map(cls)});
const className = (shape: unknown) => (shape as {name: string}).name;
/** The fixtures a sync accepts: outside core's package, with paths SHACL can express. */
const syncable = layerFixtures.filter(
  (shape) => (shape as {packageName?: string}).packageName !== '@_linked/core' && shape !== cls(Route),
);
/** A row about a shape the code no longer has. */
const gone = (iri: string) => ({id: iri, shapeHash: OTHER_HASH});

export const syncFeatures: LayerFeature[] = [
  feature('shape-hash.values', 'The canonical text of create data, by kind of value', [
      hashes('empty', 'nothing', () => ({iri: T, data: {}})),
      hashes('strings', 'strings as in the JSON', () => ({iri: T, data: {name: 'a "b"\n\\ é ☕ 🎉 \u2028 \u0001'}})),
      hashes('numbers', 'numbers', () => ({iri: T, data: {a: 0, b: -0, c: 1.5, d: 1e21, e: 1e-7, f: -3, g: 100}})),
      hashes('booleans', 'booleans', () => ({iri: T, data: {closed: true, deactivated: false}})),
      hashes('dates', 'dates', () => ({iri: T, data: {defaultValue: new Date('2024-02-29T10:00:00.000Z')}})),
      hashes('nothing', '`null` stays, "undefined" is no key', () => ({iri: T, data: {a: null, b: undefined, c: [undefined, null]}})),
      hashes('keys', 'keys sorted by UTF-16 code unit', () => ({iri: T, data: {b: 1, a: 1, B: 1, _: 1, ab: 1, '\uffee': 1, '🎉': 1}})),
      hashes('sets', 'a list of values is a set: its items sorted by their canonical text, repeats kept', () => ({
        iri: T,
        data: {message: ['b', 'a', 'b'], targetSubjectsOf: [{id: 'x:2'}, {id: 'x:1'}], mixed: [10, 9, '9', true]},
      })),
      hashes('ordered', 'a list property (`in`, `ignoredProperties`) keeps its order', () => ({
        iri: T,
        data: {ignoredProperties: [{id: 'x:2'}, {id: 'x:1'}], properties: [{__id: 'x:p', in: ['b', 'a', 'b', 1]}]},
      })),
      hashes('shapes', 'a shape by its IRI', () => ({iri: T, data: {path: {shape: PathNode, inversePath: {id: 'x:p'}}}})),
      hashes('cells', 'list cells', () => ({iri: T, data: {andShapes: rdfList([{id: 'x:2'}, {id: 'x:1'}], {base: 'x:s.and'})}})),
    ]),
  feature('shape-hash.shapes', 'The hash of every fixture shape a sync accepts', [
      ...syncable.map((shape) =>
        hashes(shape.shape.label, `the shape ${shape.shape.label}`, () => createDataOf(shape), {
          ts: `shapeSyncHash(buildNodeShapeData(${className(shape)}.shape, ${className(shape)}.shape.id), ${className(shape)}.shape.id)`,
        }),
      ),
      hashes('Extended', 'the shape given as data', () => ({iri: Extended.id, data: buildNodeShapeData(fromWire(Extended), Extended.id)}), {
        ts: 'shapeSyncHash(buildNodeShapeData(fromWire(Extended), Extended.id), Extended.id)',
      }),
      hashes('Sparse', 'a shape given as data, with empty texts, empty lists, false marks and noughts', () => ({iri: Sparse.id, data: buildNodeShapeData(fromWire(Sparse), Sparse.id)}), {
        ts: 'shapeSyncHash(buildNodeShapeData(fromWire(Sparse), Sparse.id), Sparse.id)',
      }),
      hashes('Patterns', 'patterns are hashed as `RegExp.source` writes them', () => createDataOf(cls(Patterns)), {
        ...only(Patterns),
        ts: 'shapeSyncHash(buildNodeShapeData(Patterns.shape, Patterns.shape.id), Patterns.shape.id)',
      }),
      hashes('Translated', 'languages, and the flags of a pattern that SHACL has', () => createDataOf(cls(Translated)), {
        ...only(Translated),
        ts: 'shapeSyncHash(buildNodeShapeData(Translated.shape, Translated.shape.id), Translated.shape.id)',
      }),
      hashes('Blank', 'an empty text as a value is hashed, an empty description is not', () => createDataOf(cls(Blank)), {
        ...only(Blank),
        ts: 'shapeSyncHash(buildNodeShapeData(Blank.shape, Blank.shape.id), Blank.shape.id)',
      }),
      hashes('Sealed', 'disallowed properties: `maxCount` 0, whatever was stated before', () => createDataOf(cls(Sealed)), {
        ...only(Unsealed, HalfSealed, Sealed),
        ts: 'shapeSyncHash(buildNodeShapeData(Sealed.shape, Sealed.shape.id), Sealed.shape.id)',
      }),
      hashes('Resealed', 'disallowed after a sub-shape stated a `maxCount`', () => createDataOf(cls(Resealed)), {
        ...only(Unsealed, Restated, Resealed),
        ts: 'shapeSyncHash(buildNodeShapeData(Resealed.shape, Resealed.shape.id), Resealed.shape.id)',
      }),
      hashes('Reopened', 'declared again after it was disallowed', () => createDataOf(cls(Reopened)), {
        ...only(Unsealed, HalfSealed, Sealed, Reopened),
        ts: 'shapeSyncHash(buildNodeShapeData(Reopened.shape, Reopened.shape.id), Reopened.shape.id)',
      }),
      hashes('Awake', 'disallowing a property that is switched off', () => createDataOf(cls(Awake)), {
        ...only(Dormant, Awake),
        ts: 'shapeSyncHash(buildNodeShapeData(Awake.shape, Awake.shape.id), Awake.shape.id)',
      }),
      hashes('NativeTypes', 'the datatypes that follow from native types', () => createDataOf(cls(NativeTypes)), {
        ...only(NativeTypes),
        ts: 'shapeSyncHash(buildNodeShapeData(NativeTypes.shape, NativeTypes.shape.id), NativeTypes.shape.id)',
        note: 'Declare every property but `named` with the native type and no datatype: whole numbers of any width for `whole` and `wholes`, a float of any width for `binary`, an exact decimal for `exact`. Where the language has no such type, name the datatype.',
      }),
      ...allBuiltInShapes.map((shape) =>
        hashes(`core-${shape.shape.label ?? 'Shape'}`, `the built-in shape ${shape.shape.label ?? 'Shape'}`, () => createDataOf(shape), {
          ts: `shapeSyncHash(buildNodeShapeData(${className(shape)}.shape, ${className(shape)}.shape.id), ${className(shape)}.shape.id)`,
        }),
      ),
    ]),
  feature('shape-sync.data', 'What a sync writes for every fixture shape', syncable.map((shape) =>
      syncs(shape.shape.label, `the shape ${shape.shape.label}`, (ds: IDataset) => syncShape(shape, ds, {force: true}), {
        registered: [shape],
        ts: `syncShape(${className(shape)}, ds, {force: true})`,
      }),
    )),
  feature('shape-sync.one', 'Syncing one shape', [
      syncs('new', 'a shape the store does not have', (ds) => syncShape(Topic, ds)),
      syncs('by-iri', 'named by its IRI', (ds) => syncShape('https://linked.cm/shape/field-notes/Topic', ds)),
      syncs('unchanged', 'the stored hash is the same: nothing is written', (ds) => syncShape(Topic, ds), {
        answers: () => [[upToDate(cls(Topic))]],
      }),
      syncs('changed', 'the stored hash differs: deleted and written again', (ds) => syncShape(Topic, ds), {
        answers: () => [[{id: Topic.shape.id, shapeHash: OTHER_HASH}]],
        note: 'Also what removing a property comes down to: the delete takes the old property shapes with it.',
      }),
      syncs('no-hash', 'stored without a hash', (ds) => syncShape(Topic, ds), {answers: () => [[{id: Topic.shape.id}]]}),
      syncs('no-answer', 'a store that answers `null`', (ds) => syncShape(Topic, ds), {answers: () => [null]}),
      syncs('other-rows', 'rows about other shapes are ignored', (ds) => syncShape(Topic, ds), {
        answers: () => [[{id: Section.shape.id, shapeHash: upToDate(cls(Topic)).shapeHash}]],
      }),
      syncs('force', 'forced: no read, always written', (ds) => syncShape(Topic, ds, {force: true})),
    ]),
  feature('shape-sync.all', 'Syncing every registered shape', [
      syncs('empty-store', 'an empty store: the built-in shapes first, then the rest as registered', (ds) => syncShapes(ds), only(Topic, Section)),
      syncs('unchanged', 'nothing changed: one read, no tasks', (ds) => syncShapes(ds), {
        ...only(Topic, Section),
        answers: () => [[...builtInRows(), upToDate(cls(Topic)), upToDate(cls(Section))]],
      }),
      syncs('one-changed', 'one shape changed', (ds) => syncShapes(ds), {
        ...only(Topic, Section),
        answers: () => [[...builtInRows(), {id: Topic.shape.id, shapeHash: OTHER_HASH}, upToDate(cls(Section))]],
      }),
      syncs('order', 'tasks follow the registration, not the answer', (ds) => syncShapes(ds), {
        ...only(Section, SubTopic, Part, Topic),
        answers: () => [[{id: Topic.shape.id, shapeHash: OTHER_HASH}, {id: SubTopic.shape.id}, ...builtInRows()]],
      }),
      syncs('core-package', 'other shapes of core\'s package are left out', (ds) => syncShapes(ds), {
        ...only(Person, Topic),
        answers: () => [[...builtInRows(), upToDate(cls(Topic))]],
      }),
      syncs('orphan-left', 'a stored shape without code is left alone', (ds) => syncShapes(ds), {
        ...only(Topic),
        answers: () => [[...builtInRows(), upToDate(cls(Topic)), gone('https://linked.cm/shape/field-notes/Gone')]],
      }),
      syncs('force', 'forced: no read, every shape written', (ds) => syncShapes(ds, {force: true}), only(Part)),
    ]),
  feature('shape-sync.orphans', 'Removing stored shapes without code', [
      syncs('all', 'every orphan', (ds) => syncShapes(ds, {orphanScope: 'all'}), {
        ...only(Topic, Section),
        answers: () => [
          [...builtInRows(), upToDate(cls(Topic)), upToDate(cls(Section))],
          [
            gone('https://linked.cm/shape/field-notes/Gone'),
            {id: Topic.shape.id},
            gone('https://linked.cm/shape/other/Shape'),
            {id: 'https://linked.cm/shape/field-notes/Section.subsections.singleOwner'},
            ...allBuiltInShapes.map(({shape}) => ({id: shape.id})),
            gone('https://linked.cm/shape/core/Gone'),
          ],
        ],
        note: 'The second read is about every stored shape. Generated constraints of a registered shape are no orphans.',
      }),
      syncs('owned', 'only in the namespaces of the registered shapes', (ds) => syncShapes(ds, {orphanScope: 'ownedNamespaces'}), {
        ...only(Topic, Part),
        answers: () => [
          [...builtInRows(), upToDate(cls(Topic)), upToDate(cls(Part))],
          [
            gone('https://linked.cm/shape/other/Shape'),
            gone('https://acme.example.org/shape/acme-inventory/Gone'),
            gone('https://linked.cm/shape/core/Gone'),
            gone('https://linked.cm/shape/field-notes/Gone'),
            gone('https://linked.cm/shape/field-notes/nested/Gone'),
          ],
        ],
        note: 'A namespace is the IRI up to its last `/` or `#`. That of the built-in shapes is not owned.',
      }),
      syncs('owned-built-in-only', 'with nothing but the built-in shapes no namespace is owned: nothing is deleted', (ds) => syncShapes(ds, {orphanScope: 'ownedNamespaces'}), {
        ...only(),
        answers: () => [
          builtInRows(),
          [gone('https://linked.cm/shape/field-notes/Gone'), gone('https://linked.cm/shape/core/Gone'), ...allBuiltInShapes.map(({shape}) => ({id: shape.id}))],
        ],
      }),
      syncs('none', 'the default, stated', (ds) => syncShapes(ds, {orphanScope: 'none'}), {
        ...only(Topic),
        answers: () => [[...builtInRows(), upToDate(cls(Topic))]],
      }),
      syncs('after-writes', 'after the changed shapes', (ds) => syncShapes(ds, {orphanScope: 'all'}), {
        ...only(Topic),
        answers: () => [builtInRows(), [gone('https://linked.cm/shape/field-notes/Gone')]],
      }),
      syncs('force', 'forced: only the read about orphans', (ds) => syncShapes(ds, {orphanScope: 'all', force: true}), {
        ...only(Topic),
        answers: () => [[gone('https://linked.cm/shape/field-notes/Gone')]],
      }),
    ]),
  feature('shape-sync.failures', 'What a sync refuses, and a store that fails', [
      fails('unknown-iri', 'an IRI no shape has', () => syncShape('https://linked.cm/shape/field-notes/Nothing')),
      fails('no-shape', 'a class that is not registered', () => syncShape(class Unregistered {} as never)),
      fails('core-package', 'a shape of core\'s package', () => syncShape(Person)),
      fails('built-in', 'a built-in shape', () => syncShape(Shape)),
      fails('generated-iri', 'a registered shape has the IRI of a generated constraint', () => syncShape(Section), {
        ...only(Section, Clash),
      }),
      syncs('generated-iri-all', 'the same, syncing all: nothing is read', (ds) => syncShapes(ds), only(Section, Clash)),
      syncs('negated-path', 'a path SHACL cannot express: refused after the read, before a write', (ds) => syncShape(Route, ds)),
      syncs('negated-path-all', 'one such path refuses the sync of all', (ds) => syncShapes(ds), only(Topic, Route)),
      syncs('negated-path-force', 'forced, only its own task fails', (ds) => syncShapes(ds, {force: true}), only(Route)),
      syncs('read-fails', 'the read fails: nothing is written', (ds) => syncShape(Topic, ds), {fails: 0}),
      syncs('read-fails-all', 'the read fails, syncing all', (ds) => syncShapes(ds), {...only(Topic), fails: 0}),
      syncs('delete-fails', 'the delete fails: no create follows', (ds) => syncShape(Topic, ds), {fails: 1}),
      syncs('create-fails', 'the create fails: the shape stays deleted', (ds) => syncShape(Topic, ds), {fails: 2}),
      syncs('one-task-fails', 'one task fails, the others stand on their own', (ds) => syncShapes(ds), {
        ...only(Topic, Crate, Part),
        answers: () => [builtInRows()],
        fails: 1,
      }),
    ]),
];
