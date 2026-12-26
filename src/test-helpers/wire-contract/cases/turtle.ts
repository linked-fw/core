/** Shapes as Turtle, byte for byte. */
import {packageShapesTurtle, shapesToTurtle, singleOwnerShapesTurtle} from '../../../shapes/shapesToTurtle';
import {fromWire} from '../../../shapes/nodeShapeWire';
import {Awake, Blank, Crate, Dormant, Extended, HalfSealed, Patterns, Reopened, Resealed, Restated, Sealed, Sparse, SubTopic, Trail, Translated, Unsealed} from '../moreShapes';
import {ACME_PACKAGE, Article, CONTRACT_PREFIXES, FIELD, FIELD_PACKAGE, Part, Route, Section, Topic} from '../shapes';
import {fails, layerFixtures, turtle, feature, type LayerFeature} from '../shapesLayer';

const prefixes = {field: CONTRACT_PREFIXES.field};
const withoutRoute = layerFixtures.filter((shape) => shape !== (Route as unknown));
const classes = (...shapes: unknown[]) => shapes as typeof layerFixtures;
/** The name a shape has in `ts`: its class. */
const className = (shape: unknown) => (shape as {name: string}).name;

export const turtleFeatures: LayerFeature[] = [
  feature('turtle.shapes', 'One shape as Turtle, for every fixture shape', [
      ...withoutRoute.map((shape) =>
        turtle(shape.shape.label, `the shape ${shape.shape.label}`, () => shapesToTurtle([shape], {prefixes}), {
          ts: `shapesToTurtle([${className(shape)}], {prefixes: {field: 'https://example.org/field/'}})`,
        }),
      ),
      turtle('Extended', 'a shape given as data, with the metadata no decorator sets', () => shapesToTurtle([fromWire(Extended)], {prefixes}), {
        ts: "shapesToTurtle([fromWire(Extended)], {prefixes: {field: 'https://example.org/field/'}})",
      }),
      turtle('Sparse', 'a shape given as data, with empty texts, empty lists, false marks and noughts', () => shapesToTurtle([fromWire(Sparse)], {prefixes}), {
        ts: "shapesToTurtle([fromWire(Sparse)], {prefixes: {field: 'https://example.org/field/'}})",
      }),
      turtle('Patterns', 'patterns as `RegExp.source` writes them', () => shapesToTurtle([Patterns], {prefixes}), {
        registered: classes(Patterns),
        ts: "shapesToTurtle([Patterns], {prefixes: {field: 'https://example.org/field/'}})",
      }),
      turtle('Translated', 'languages, and the flags of a pattern that SHACL has', () => shapesToTurtle([Translated], {prefixes}), {
        registered: classes(Translated),
        ts: "shapesToTurtle([Translated], {prefixes: {field: 'https://example.org/field/'}})",
      }),
      turtle('Blank', 'an empty text as a value is written, an empty description is not', () => shapesToTurtle([Blank], {prefixes}), {
        registered: classes(Blank),
        ts: "shapesToTurtle([Blank], {prefixes: {field: 'https://example.org/field/'}})",
      }),
      turtle('Sealed', 'disallowed properties: `maxCount` 0, whatever was stated before', () => shapesToTurtle([Sealed], {prefixes}), {
        registered: classes(Unsealed, HalfSealed, Sealed),
        ts: "shapesToTurtle([Sealed], {prefixes: {field: 'https://example.org/field/'}})",
      }),
      turtle('Resealed', 'disallowed after a sub-shape stated a `maxCount`', () => shapesToTurtle([Resealed], {prefixes}), {
        registered: classes(Unsealed, Restated, Resealed),
        ts: "shapesToTurtle([Resealed], {prefixes: {field: 'https://example.org/field/'}})",
      }),
      turtle('Reopened', 'declared again after it was disallowed', () => shapesToTurtle([Reopened], {prefixes}), {
        registered: classes(Unsealed, HalfSealed, Sealed, Reopened),
        ts: "shapesToTurtle([Reopened], {prefixes: {field: 'https://example.org/field/'}})",
      }),
      turtle('Awake', 'disallowing a property that is switched off', () => shapesToTurtle([Awake], {prefixes}), {
        registered: classes(Dormant, Awake),
        ts: "shapesToTurtle([Awake], {prefixes: {field: 'https://example.org/field/'}})",
      }),
    ]),
  feature('turtle.options', 'Several shapes, prefixes, and what is refused', [
      turtle('no-prefixes', 'without prefixes of its own: full IRIs', () => shapesToTurtle([Topic])),
      turtle('several', 'several shapes: subjects by IRI, whatever the order given', () => shapesToTurtle([Topic, Section, Part])),
      turtle('several-reversed', 'the same, given in another order', () => shapesToTurtle([Part, Section, Topic])),
      turtle('repeated', 'a shape given twice is written once', () => shapesToTurtle([Topic, Topic])),
      turtle('blank-nodes', 'the path nodes of two shapes stay apart', () => shapesToTurtle([Trail, SubTopic])),
      turtle('none', 'no shapes: the prefixes only', () => shapesToTurtle([])),
      turtle('longest', 'the longest namespace that fits is used', () =>
        shapesToTurtle([Topic], {prefixes: {e: 'https://example.org/', field: 'https://example.org/field/', topic: 'https://example.org/field/Top'}}),
      ),
      turtle('same-namespace', 'two names for one namespace: the first by name', () =>
        shapesToTurtle([Topic], {prefixes: {z: 'https://example.org/field/', f: 'https://example.org/field/'}}),
      ),
      turtle('fixed-again', 'a fixed prefix may be repeated as it is', () =>
        shapesToTurtle([], {prefixes: {sh: 'http://www.w3.org/ns/shacl#'}}),
      ),
      turtle('own-namespace', 'an own namespace takes the empty prefix', () =>
        shapesToTurtle([Section], {ownNamespace: 'https://linked.cm/shape/field-notes/'}),
      ),
      fails('fixed-prefix', 'a fixed prefix for another namespace', () => shapesToTurtle([], {prefixes: {sh: 'https://example.org/'}})),
      fails('prefix-name', 'a name that is no prefix', () => shapesToTurtle([], {prefixes: {'1st': 'https://example.org/'}})),
      fails('prefix-namespace', 'a namespace that is no absolute IRI', () => shapesToTurtle([], {prefixes: {e: 'example'}})),
      fails('own-namespace-relative', 'an own namespace that is no absolute IRI', () => shapesToTurtle([], {ownNamespace: '/shape/'})),
      fails('no-id', 'a shape without an IRI', () => shapesToTurtle([{propertyShapes: []} as never])),
      fails('negated-path', 'a path SHACL cannot express', () => shapesToTurtle([Route])),
      fails('invalid-metadata', 'metadata of the wrong kind: the data is validated like any create', () =>
        shapesToTurtle([{id: 'urn:s', propertyShapes: [{id: 'urn:s.a', label: 'a', path: {id: 'urn:p'}, displayRank: 2.5}]}]),
      ),
      fails('unsafe-iri', 'an IRI Turtle cannot hold', () => shapesToTurtle([{id: 'https://example.org/a b', propertyShapes: []}])),
    ]),
  feature('turtle.single-owner', 'The generated single-owner constraints as Turtle', [
      turtle('one', 'one owned relation', () => singleOwnerShapesTurtle([Section], {prefixes: {field: 'https://example.org/field/'}})),
      turtle('lists', 'owned relations and lists', () => singleOwnerShapesTurtle([Article], {prefixes: {field: 'https://example.org/field/'}})),
      turtle('several', 'of several shapes', () => singleOwnerShapesTurtle([Article, Topic, Section])),
      turtle('nothing-owned', 'nothing owned', () => singleOwnerShapesTurtle([Topic])),
      turtle('no-target-class', 'an owner without a target class', () => singleOwnerShapesTurtle([Crate])),
      turtle('complex-path', 'owned through a path of several steps', () => singleOwnerShapesTurtle([Trail])),
    ]),
  feature('turtle.packages', 'The shapes of a package as Turtle', [
      turtle('core', 'the built-in shapes', () => packageShapesTurtle('@_linked/core')),
      turtle('package', 'a package: its shape namespace is the empty prefix', () => packageShapesTurtle(FIELD_PACKAGE, {prefixes: {field: FIELD}}), {
        registered: withoutRoute,
        note: '`FIELD_PACKAGE` is `@example/Field_Notes`, `FIELD` is `https://example.org/field/`. Registered: every fixture but `Route`.',
      }),
      turtle('base-uri', 'a package with a root of its own', () => packageShapesTurtle(ACME_PACKAGE), {
        note: '`ACME_PACKAGE` is `acme.inventory`.',
      }),
      turtle('unknown', 'a package without shapes', () => packageShapesTurtle('nothing')),
      fails('negated-path', 'one path SHACL cannot express refuses the whole package', () => packageShapesTurtle(FIELD_PACKAGE)),
    ]),
];
