/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Shape sync persists what the 2.30.0 release persisted, with two deliberate changes. 2.30.0 wrote
 * complex sh:path values as blank nodes through `__blank` node-data; this version mints them from
 * the sh:nodeKind of the metamodel's path properties instead. The golden below is the INSERT DATA
 * 2.30.0 (`npm i @_linked/core@2.30.0`) sends for this fixture, captured from its published
 * build: every complex path form, a `contains` property (its generated single-owner shape) and an
 * `sh:in` list (IRI cells). Blank labels are compared normalized.
 *
 * The second change (per-property ownership): the single-owner `owners` property shape counts
 * only owners of the declaring class (subclass instances through the store's inference). 2.30.0 wrote `sh:maxCount 1`; it is now
 * `sh:qualifiedValueShape [ sh:class fx:Fixture ] ; sh:qualifiedMaxCount 1`, and its blank labels
 * follow on from the path's.
 *
 * The third change: the NodeShape also carries `core:shapeHash`, the content hash of what sync
 * wrote (so the next sync can skip an unchanged shape). It is the last triple of the create and is
 * checked separately, then removed before the comparison.
 *
 * The fourth change: shapes are written as declared. 2.30.0 copied the inherited property shapes
 * (here the root Shape's `label` and `type`) under every shape; they are no longer written (a
 * reader follows `core:isExtending`, and a data-only shape inherits the root's).
 *
 * The golden is paired with SHAPE_HASH_VERSION in SHAPE_HASH_LEDGER below. Sync skips a stored
 * shape whose hash is unchanged, so a change to the SHACL it writes must bump the version, or
 * existing stores keep the old triples. The ledger test fails when the golden changed but the
 * version did not.
 */
import {describe, expect, test} from '@jest/globals';
import {linkedPackage} from '../utils/Package';
import {Shape} from '../shapes/Shape';
import {literalProperty, objectProperty} from '../shapes/SHACL';
import {SparqlDataset} from '../sparql/SparqlDataset';
import type {SparqlQueryResults} from '../sparql/resultMapping';
import {syncShape, SHAPE_HASH_VERSION} from '../shapes/syncShapes';
import {sha256Hex} from '../utils/sha256';
import '../shapes/index';

const {linkedShape} = linkedPackage('sync-fixture');
const X = 'https://example.org/fx#';

@linkedShape
class Img extends Shape {
  static targetClass = {id: `${X}Img`};
}

@linkedShape
class Fixture extends Shape {
  static targetClass = {id: `${X}Fixture`};

  @literalProperty({path: {id: `${X}name`}, maxCount: 1})
  get name(): string {
    return null;
  }

  @objectProperty({path: {id: `${X}image`}, shape: Img, maxCount: 1, contains: true})
  get image(): Img {
    return null;
  }

  @objectProperty({path: {inv: {id: `${X}parent`}}})
  get children(): unknown {
    return null;
  }

  @objectProperty({path: {alt: [{id: `${X}a`}, {zeroOrMore: {id: `${X}b`}}, {inv: {id: `${X}c`}}]}})
  get alts(): unknown {
    return null;
  }

  @objectProperty({path: {seq: [{id: `${X}worksAt`}, {inv: {id: `${X}locatedIn`}}, {id: `${X}d`}]}})
  get seq(): unknown {
    return null;
  }

  @objectProperty({path: {oneOrMore: {id: `${X}knows`}}})
  get oom(): unknown {
    return null;
  }

  @objectProperty({path: {zeroOrOne: {seq: [{id: `${X}e`}, {id: `${X}f`}]}}})
  get zoo(): unknown {
    return null;
  }

  @literalProperty({path: {id: `${X}status`}, in: ['open', 'closed', {id: `${X}Other`}]})
  get status(): string {
    return null;
  }
}

/** Records the updates a sync sends; selects answer with no rows. */
class Capture extends SparqlDataset {
  updates: string[] = [];
  protected async executeSparqlSelect(): Promise<SparqlQueryResults> {
    return {head: {vars: []}, results: {bindings: []}};
  }
  protected async executeSparqlUpdate(sparql: string): Promise<void> {
    this.updates.push(sparql);
  }
}

const GOLDEN_SYNC_OUTPUT = `INSERT DATA {
  <https://linked.cm/shape/sync-fixture/Fixture> rdf:type shacl:NodeShape .
  <https://linked.cm/shape/sync-fixture/Fixture> shacl:targetClass <https://example.org/fx#Fixture> .
  <https://linked.cm/shape/sync-fixture/Fixture> shacl:property <https://linked.cm/shape/sync-fixture/Fixture.name> .
  <https://linked.cm/shape/sync-fixture/Fixture.name> rdf:type shacl:PropertyShape .
  <https://linked.cm/shape/sync-fixture/Fixture.name> shacl:path <https://example.org/fx#name> .
  <https://linked.cm/shape/sync-fixture/Fixture.name> rdfs:label "name" .
  <https://linked.cm/shape/sync-fixture/Fixture.name> shacl:nodeKind shacl:Literal .
  <https://linked.cm/shape/sync-fixture/Fixture.name> shacl:maxCount "1"^^xsd:integer .
  <https://linked.cm/shape/sync-fixture/Fixture> shacl:property <https://linked.cm/shape/sync-fixture/Fixture.image> .
  <https://linked.cm/shape/sync-fixture/Fixture.image> rdf:type shacl:PropertyShape .
  <https://linked.cm/shape/sync-fixture/Fixture.image> shacl:path <https://example.org/fx#image> .
  <https://linked.cm/shape/sync-fixture/Fixture.image> rdfs:label "image" .
  <https://linked.cm/shape/sync-fixture/Fixture.image> shacl:nodeKind shacl:IRI .
  <https://linked.cm/shape/sync-fixture/Fixture.image> shacl:maxCount "1"^^xsd:integer .
  <https://linked.cm/shape/sync-fixture/Fixture.image> shacl:node <https://linked.cm/shape/sync-fixture/Img> .
  <https://linked.cm/shape/sync-fixture/Fixture.image> core:contains "true"^^xsd:boolean .
  <https://linked.cm/shape/sync-fixture/Fixture> shacl:property <https://linked.cm/shape/sync-fixture/Fixture.children> .
  <https://linked.cm/shape/sync-fixture/Fixture.children> rdf:type shacl:PropertyShape .
  <https://linked.cm/shape/sync-fixture/Fixture.children> shacl:path _:b0 .
  _:b0 shacl:inversePath <https://example.org/fx#parent> .
  <https://linked.cm/shape/sync-fixture/Fixture.children> rdfs:label "children" .
  <https://linked.cm/shape/sync-fixture/Fixture.children> shacl:nodeKind shacl:IRI .
  <https://linked.cm/shape/sync-fixture/Fixture> shacl:property <https://linked.cm/shape/sync-fixture/Fixture.alts> .
  <https://linked.cm/shape/sync-fixture/Fixture.alts> rdf:type shacl:PropertyShape .
  <https://linked.cm/shape/sync-fixture/Fixture.alts> shacl:path _:b1 .
  _:b1 shacl:alternativePath _:b2 .
  _:b2 rdf:first <https://example.org/fx#a> .
  _:b2 rdf:rest _:b3 .
  _:b3 rdf:first _:b4 .
  _:b4 shacl:zeroOrMorePath <https://example.org/fx#b> .
  _:b3 rdf:rest _:b5 .
  _:b5 rdf:first _:b6 .
  _:b6 shacl:inversePath <https://example.org/fx#c> .
  _:b5 rdf:rest rdf:nil .
  <https://linked.cm/shape/sync-fixture/Fixture.alts> rdfs:label "alts" .
  <https://linked.cm/shape/sync-fixture/Fixture.alts> shacl:nodeKind shacl:IRI .
  <https://linked.cm/shape/sync-fixture/Fixture> shacl:property <https://linked.cm/shape/sync-fixture/Fixture.seq> .
  <https://linked.cm/shape/sync-fixture/Fixture.seq> rdf:type shacl:PropertyShape .
  <https://linked.cm/shape/sync-fixture/Fixture.seq> shacl:path _:b7 .
  _:b7 rdf:first <https://example.org/fx#worksAt> .
  _:b7 rdf:rest _:b8 .
  _:b8 rdf:first _:b9 .
  _:b9 shacl:inversePath <https://example.org/fx#locatedIn> .
  _:b8 rdf:rest _:b10 .
  _:b10 rdf:first <https://example.org/fx#d> .
  _:b10 rdf:rest rdf:nil .
  <https://linked.cm/shape/sync-fixture/Fixture.seq> rdfs:label "seq" .
  <https://linked.cm/shape/sync-fixture/Fixture.seq> shacl:nodeKind shacl:IRI .
  <https://linked.cm/shape/sync-fixture/Fixture> shacl:property <https://linked.cm/shape/sync-fixture/Fixture.oom> .
  <https://linked.cm/shape/sync-fixture/Fixture.oom> rdf:type shacl:PropertyShape .
  <https://linked.cm/shape/sync-fixture/Fixture.oom> shacl:path _:b11 .
  _:b11 shacl:oneOrMorePath <https://example.org/fx#knows> .
  <https://linked.cm/shape/sync-fixture/Fixture.oom> rdfs:label "oom" .
  <https://linked.cm/shape/sync-fixture/Fixture.oom> shacl:nodeKind shacl:IRI .
  <https://linked.cm/shape/sync-fixture/Fixture> shacl:property <https://linked.cm/shape/sync-fixture/Fixture.zoo> .
  <https://linked.cm/shape/sync-fixture/Fixture.zoo> rdf:type shacl:PropertyShape .
  <https://linked.cm/shape/sync-fixture/Fixture.zoo> shacl:path _:b12 .
  _:b12 shacl:zeroOrOnePath _:b13 .
  _:b13 rdf:first <https://example.org/fx#e> .
  _:b13 rdf:rest _:b14 .
  _:b14 rdf:first <https://example.org/fx#f> .
  _:b14 rdf:rest rdf:nil .
  <https://linked.cm/shape/sync-fixture/Fixture.zoo> rdfs:label "zoo" .
  <https://linked.cm/shape/sync-fixture/Fixture.zoo> shacl:nodeKind shacl:IRI .
  <https://linked.cm/shape/sync-fixture/Fixture> shacl:property <https://linked.cm/shape/sync-fixture/Fixture.status> .
  <https://linked.cm/shape/sync-fixture/Fixture.status> rdf:type shacl:PropertyShape .
  <https://linked.cm/shape/sync-fixture/Fixture.status> shacl:path <https://example.org/fx#status> .
  <https://linked.cm/shape/sync-fixture/Fixture.status> rdfs:label "status" .
  <https://linked.cm/shape/sync-fixture/Fixture.status> shacl:nodeKind shacl:Literal .
  <https://linked.cm/shape/sync-fixture/Fixture.status> shacl:in <https://linked.cm/shape/sync-fixture/Fixture.status.in.0> .
  <https://linked.cm/shape/sync-fixture/Fixture.status.in.0> rdf:type rdf:List .
  <https://linked.cm/shape/sync-fixture/Fixture.status.in.0> rdf:first "open" .
  <https://linked.cm/shape/sync-fixture/Fixture.status.in.0> rdf:rest <https://linked.cm/shape/sync-fixture/Fixture.status.in.1> .
  <https://linked.cm/shape/sync-fixture/Fixture.status.in.1> rdf:type rdf:List .
  <https://linked.cm/shape/sync-fixture/Fixture.status.in.1> rdf:first "closed" .
  <https://linked.cm/shape/sync-fixture/Fixture.status.in.1> rdf:rest <https://linked.cm/shape/sync-fixture/Fixture.status.in.2> .
  <https://linked.cm/shape/sync-fixture/Fixture.status.in.2> rdf:type rdf:List .
  <https://linked.cm/shape/sync-fixture/Fixture.status.in.2> rdf:first <https://example.org/fx#Other> .
  <https://linked.cm/shape/sync-fixture/Fixture.status.in.2> rdf:rest rdf:nil .
  <https://linked.cm/shape/sync-fixture/Fixture> core:generatedShape <https://linked.cm/shape/sync-fixture/Fixture.image.singleOwner> .
  <https://linked.cm/shape/sync-fixture/Fixture.image.singleOwner> rdf:type shacl:NodeShape .
  <https://linked.cm/shape/sync-fixture/Fixture.image.singleOwner> core:generated "true"^^xsd:boolean .
  <https://linked.cm/shape/sync-fixture/Fixture.image.singleOwner> shacl:targetObjectsOf <https://example.org/fx#image> .
  <https://linked.cm/shape/sync-fixture/Fixture.image.singleOwner> shacl:property <https://linked.cm/shape/sync-fixture/Fixture.image.singleOwner.owners> .
  <https://linked.cm/shape/sync-fixture/Fixture.image.singleOwner.owners> rdf:type shacl:PropertyShape .
  <https://linked.cm/shape/sync-fixture/Fixture.image.singleOwner.owners> rdfs:label "owners" .
  <https://linked.cm/shape/sync-fixture/Fixture.image.singleOwner.owners> shacl:path _:b15 .
  _:b15 shacl:inversePath <https://example.org/fx#image> .
  <https://linked.cm/shape/sync-fixture/Fixture.image.singleOwner.owners> shacl:qualifiedValueShape _:b16 .
  _:b16 shacl:class <https://example.org/fx#Fixture> .
  <https://linked.cm/shape/sync-fixture/Fixture.image.singleOwner.owners> shacl:qualifiedMaxCount "1"^^xsd:integer .
}`;

/**
 * Each SHAPE_HASH_VERSION, paired with the SHA-256 (hex) of the GOLDEN_SYNC_OUTPUT it was
 * generated for. Append-only: when the golden changes, bump SHAPE_HASH_VERSION
 * (src/shapes/syncShapes.ts) by one and append an entry; never edit an existing one. A bump for a
 * change this fixture does not show appends the previous digest again.
 */
const SHAPE_HASH_LEDGER: ReadonlyArray<{version: number; goldenDigest: string}> = [
  {version: 1, goldenDigest: '745c0583dff0d2a757431a8ab45eb3fc84db0375c5ef9b41b9370147a9a887d0'},
  // The single-owner constraint names one sh:class where it listed every sub-shape's class in an
  // sh:or; this fixture has no sub-shape, so its golden is unchanged.
  {version: 2, goldenDigest: '745c0583dff0d2a757431a8ab45eb3fc84db0375c5ef9b41b9370147a9a887d0'},
  // Shapes as declared: the root Shape's `label` and `type` are no longer copied under the shape.
  {version: 3, goldenDigest: 'f378a93237c5680c3f5bd5f2ed2983bca5067910426552aacf04cc58bb7a5939'},
  // sh:ignoredProperties is a list property, written as an rdf:List; this fixture has none, so its
  // golden is unchanged.
  {version: 4, goldenDigest: 'f378a93237c5680c3f5bd5f2ed2983bca5067910426552aacf04cc58bb7a5939'},
  // A shape's declared property groups as sh:PropertyGroup nodes it owns; this fixture has none,
  // so its golden is unchanged.
  {version: 5, goldenDigest: 'f378a93237c5680c3f5bd5f2ed2983bca5067910426552aacf04cc58bb7a5939'},
  // Child IRIs with `.`: property shapes at `{shape}.{accessor}`, list cells at `{ps}.in.{i}`,
  // single-owner shapes at `{shape}.{accessor}.singleOwner` and their `….owners`.
  {version: 6, goldenDigest: '923f2dfa0c49f79da88efa385a625a4fcc149140dcc8b70fb9aaf403115b2f2f'},
  // Property groups at `{shape}.{key}`; this fixture has none, so its golden is unchanged.
  {version: 7, goldenDigest: '923f2dfa0c49f79da88efa385a625a4fcc149140dcc8b70fb9aaf403115b2f2f'},
  // An override is written as declared (what it inherits is left out); this fixture has no
  // override, so its golden is unchanged.
  {version: 8, goldenDigest: '923f2dfa0c49f79da88efa385a625a4fcc149140dcc8b70fb9aaf403115b2f2f'},
];

const insertDataOf = (updates: string[]) => {
  const create = updates.find((u) => u.includes('INSERT DATA'))!;
  return create.slice(create.indexOf('INSERT DATA {'));
};
const normalizeLabels = (sparql: string) => sparql.replace(/_:b\d+/g, '_:B');

describe('shape sync output equals the 2.30.0 release, but for the qualified single-owner constraint', () => {
  test('the INSERT DATA of a fixture with every complex path form', async () => {
    const ds = new Capture();
    await syncShape(Fixture, ds)();
    expect(ds.updates).toHaveLength(2);
    const HASH_TRIPLE =
      /\n  <https:\/\/linked\.cm\/shape\/sync-fixture\/Fixture> core:shapeHash "[0-9a-f]{64}" \.(?=\n\})/;
    const withHash = insertDataOf(ds.updates);
    expect(withHash).toMatch(HASH_TRIPLE);
    const actual = withHash.replace(HASH_TRIPLE, '');
    expect(normalizeLabels(actual)).toBe(normalizeLabels(GOLDEN_SYNC_OUTPUT));
    // Not needed for equivalence, but true today: the labels match too.
    expect(actual).toBe(GOLDEN_SYNC_OUTPUT);
  });
});

describe('the golden SHACL output is paired with SHAPE_HASH_VERSION', () => {
  test('the ledger is consecutive, starting at version 1', () => {
    expect(SHAPE_HASH_LEDGER.map((e) => e.version)).toEqual(SHAPE_HASH_LEDGER.map((_, i) => i + 1));
  });

  test('the golden was not regenerated without bumping SHAPE_HASH_VERSION', () => {
    const digest = sha256Hex(GOLDEN_SYNC_OUTPUT);
    const last = SHAPE_HASH_LEDGER[SHAPE_HASH_LEDGER.length - 1];
    const next = last.version + 1;
    if (SHAPE_HASH_VERSION === last.version && digest !== last.goldenDigest) {
      throw new Error(
        `GOLDEN_SYNC_OUTPUT changed (sha256 ${digest}), but SHAPE_HASH_VERSION is still ` +
          `${last.version}, which SHAPE_HASH_LEDGER records for the previous golden ` +
          `(sha256 ${last.goldenDigest}).\n` +
          `Shape sync skips every stored shape whose hash is unchanged, so without a bump existing ` +
          `stores keep the old SHACL. To fix:\n` +
          `  1. In src/shapes/syncShapes.ts, set SHAPE_HASH_VERSION = ${next}.\n` +
          `  2. In src/tests/shape-sync-output-equivalence.test.ts, append to SHAPE_HASH_LEDGER:\n` +
          `       {version: ${next}, goldenDigest: '${digest}'},\n` +
          `     Do not edit the existing entry.`,
      );
    }
    if (SHAPE_HASH_VERSION !== last.version) {
      throw new Error(
        `SHAPE_HASH_VERSION is ${SHAPE_HASH_VERSION}, but the last SHAPE_HASH_LEDGER entry is ` +
          `version ${last.version}. SHAPE_HASH_VERSION goes up by exactly one (to ${next}), and ` +
          `each bump is recorded by appending to SHAPE_HASH_LEDGER in ` +
          `src/tests/shape-sync-output-equivalence.test.ts:\n` +
          `  {version: ${next}, goldenDigest: '${digest}'},`,
      );
    }
    expect({version: SHAPE_HASH_VERSION, goldenDigest: digest}).toEqual(last);
  });
});
