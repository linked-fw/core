/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * Property groups declared on a shape (`shapeGroups`, `@linkedShape({groups})`, `group:
 * groups.<key>`): minted IRIs, the refusal of a group the shape does not declare, what shape sync
 * and the shapes Turtle write (sh:PropertyGroup, sh:order as xsd:decimal, core:displayHidden,
 * sh:group), and sh:ignoredProperties written as an rdf:List.
 */
import {describe, expect, test} from '@jest/globals';
import {linkedPackage} from '../utils/Package';
import {Shape} from '../shapes/Shape';
import {literalProperty, NodeShape} from '../shapes/SHACL';
import {getPropertyShape, type NodeShapeData} from '../shapes/nodeShapeData';
import {shapeGroups, shapeGroupIri} from '../shapes/shapeGroups';
import {shapesToTurtle} from '../shapes/shapesToTurtle';
import {buildNodeShapeData, syncShape} from '../shapes/syncShapes';
import {fromWire, toWire} from '../shapes/nodeShapeWire';
import {SparqlDataset} from '../sparql/SparqlDataset';
import type {SparqlQueryResults} from '../sparql/resultMapping';
import {xsd} from '../ontologies/xsd';
import '../shapes/index';

const {linkedShape} = linkedPackage('groups-fixture');
const X = 'https://example.org/groups#';
const S = 'https://linked.cm/shape/groups-fixture/';

const groups = shapeGroups({
  basics: {label: 'Basics', order: 1},
  provenance: {label: 'Provenance', order: 2.5, description: 'Where it came from', displayHidden: true},
});

@linkedShape({groups, closed: true, ignoredProperties: [{id: `${X}extra`}, {id: `${X}other`}]})
class Article extends Shape {
  static targetClass = {id: `${X}Article`};

  @literalProperty({path: {id: `${X}title`}, datatype: xsd.string, maxCount: 1, group: groups.basics, order: 1})
  get title(): string {
    return null;
  }

  @literalProperty({path: {id: `${X}source`}, maxCount: 1, group: groups.provenance, order: 2})
  get source(): string {
    return null;
  }

  @literalProperty({path: {id: `${X}note`}, maxCount: 1})
  get note(): string {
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

const A = `${S}Article`;
const BASICS = `${A}.basics`;
const PROVENANCE = `${A}.provenance`;

describe('shapeGroups', () => {
  test('returns each group with its key, frozen', () => {
    expect(groups.basics).toEqual({key: 'basics', label: 'Basics', order: 1});
    expect(groups.provenance).toEqual({
      key: 'provenance',
      label: 'Provenance',
      order: 2.5,
      description: 'Where it came from',
      displayHidden: true,
    });
    expect(Object.isFrozen(groups)).toBe(true);
    expect(Object.isFrozen(groups.basics)).toBe(true);
  });

  test('refuses a key that is no IRI segment, an empty label and an order that is no number', () => {
    expect(() => shapeGroups({'two words': {label: 'x', order: 1}})).toThrow(/not a valid group key/);
    expect(() => shapeGroups({a: {label: ' ', order: 1}})).toThrow(/needs a label/);
    expect(() => shapeGroups({a: {label: 'A', order: Number.NaN}})).toThrow(/not a finite number/);
  });

  test('a misspelled key is a type error', () => {
    // Never called: the line below is checked by the type checker only.
    const typo = () =>
      // @ts-expect-error `basic` is not a key of the declared groups.
      groups.basic;
    expect(typeof typo).toBe('function');
  });
});

describe('a shape with groups', () => {
  test('mints one IRI per group under the shape IRI', () => {
    expect(shapeGroupIri(A, 'basics')).toBe(BASICS);
    expect(Article.shape.groups).toEqual([
      {id: BASICS, label: 'Basics', order: 1},
      {id: PROVENANCE, label: 'Provenance', order: 2.5, description: 'Where it came from', displayHidden: true},
    ]);
  });

  test('its properties name their group by IRI; an ungrouped one has none', () => {
    expect(getPropertyShape(Article.shape, 'title')!.group).toEqual({id: BASICS});
    expect(getPropertyShape(Article.shape, 'source')!.group).toEqual({id: PROVENANCE});
    expect(getPropertyShape(Article.shape, 'note')!.group).toBeUndefined();
  });

  test('the groups survive the wire', () => {
    const wire = JSON.parse(JSON.stringify(toWire(Article.shape)));
    expect(wire.groups).toEqual(Article.shape.groups);
    expect(fromWire(wire).groups).toEqual(Article.shape.groups);
  });
});

describe('a group the shape does not declare is refused', () => {
  test('at registration: a group of another shape', () => {
    const others = shapeGroups({basics: {label: 'Basics', order: 1}});
    expect(() => {
      @linkedShape({groups})
      class Borrower extends Shape {
        static targetClass = {id: `${X}Borrower`};
        @literalProperty({path: {id: `${X}title`}, group: others.basics})
        get title(): string {
          return null;
        }
      }
      return Borrower;
    }).toThrow(/names the group "basics", which neither its shape nor a super-shape declares/);
  });

  test('at registration: a shape that declares no groups', () => {
    expect(() => {
      @linkedShape
      class NoGroups extends Shape {
        static targetClass = {id: `${X}NoGroups`};
        @literalProperty({path: {id: `${X}title`}, group: groups.basics})
        get title(): string {
          return null;
        }
      }
      return NoGroups;
    }).toThrow(/names the group "basics", which neither its shape nor a super-shape declares/);
  });

  test('when written: a data-only shape whose property names an undeclared group', () => {
    const data: NodeShapeData = {
      id: `${X}shape/DataOnly`,
      targetClass: {id: `${X}DataOnly`},
      groups: [{id: `${X}shape/DataOnly.a`, label: 'A', order: 1}],
      propertyShapes: [
        {id: `${X}shape/DataOnly.title`, label: 'title', path: {id: `${X}title`}, group: {id: `${X}elsewhere`}},
      ],
    };
    expect(() => buildNodeShapeData(data, data.id)).toThrow(
      `The property "title" of shape ${X}shape/DataOnly names the group <${X}elsewhere>, which neither the shape nor a super-shape declares in its groups.`,
    );
    expect(() => shapesToTurtle([data])).toThrow(/nor a super-shape declares in its groups/);
  });

  test('when declared: a group named as an accessor of the same shape', () => {
    const clash = shapeGroups({title: {label: 'Title', order: 1}});
    expect(() => {
      @linkedShape({groups: clash})
      class Clashing extends Shape {
        static targetClass = {id: `${X}Clashing`};
        @literalProperty({path: {id: `${X}title`}})
        get title(): string {
          return null;
        }
      }
      return Clashing;
    }).toThrow(/has both a group and a property named "title"\. Rename the group/);
  });

  test('when written: a data-only shape with a group named as one of its properties', () => {
    const data: NodeShapeData = {
      id: `${X}shape/DataClash`,
      targetClass: {id: `${X}DataClash`},
      groups: [{id: `${X}shape/DataClash.title`, label: 'Title', order: 1}],
      propertyShapes: [{id: `${X}shape/DataClash.title`, label: 'title', path: {id: `${X}title`}}],
    };
    expect(() => buildNodeShapeData(data, data.id)).toThrow(
      `Shape ${X}shape/DataClash has both a group and a property named "title". Rename the group: ` +
        `a group key may not be an accessor of its shape.`,
    );
  });
});

describe('what is written', () => {
  test('shape sync: the groups as sh:PropertyGroup nodes the shape owns, sh:group on the properties', async () => {
    const ds = new Capture();
    await syncShape(Article, ds)();
    const insert = ds.updates.find((u) => u.includes('INSERT DATA'))!;
    for (const triple of [
      `<${A}> core:propertyGroup <${BASICS}> .`,
      `<${BASICS}> rdf:type shacl:PropertyGroup .`,
      `<${BASICS}> rdfs:label "Basics" .`,
      `<${BASICS}> shacl:order "1"^^xsd:decimal .`,
      `<${A}> core:propertyGroup <${PROVENANCE}> .`,
      `<${PROVENANCE}> rdfs:label "Provenance" .`,
      `<${PROVENANCE}> shacl:order "2.5"^^xsd:decimal .`,
      `<${PROVENANCE}> rdfs:comment "Where it came from" .`,
      `<${PROVENANCE}> core:displayHidden "true"^^xsd:boolean .`,
      `<${A}.title> shacl:group <${BASICS}> .`,
      `<${A}.source> shacl:group <${PROVENANCE}> .`,
      `<${A}.source> shacl:order "2"^^xsd:decimal .`,
    ]) {
      expect(insert).toContain(triple);
    }
    expect(insert).not.toContain(`<${BASICS}> core:displayHidden`);
    expect(insert).not.toContain(`<${A}.note> shacl:group`);
  });

  test('shapes Turtle: the same, with IRI subjects only', () => {
    const ttl = shapesToTurtle([Article]);
    expect(ttl).toContain(
      `<${BASICS}>\n  a sh:PropertyGroup ;\n  rdfs:label "Basics" ;\n  sh:order "1"^^xsd:decimal .`,
    );
    expect(ttl).toContain(
      `<${PROVENANCE}>\n  a sh:PropertyGroup ;\n  rdfs:comment "Where it came from" ;\n  rdfs:label "Provenance" ;\n` +
        `  sh:order "2.5"^^xsd:decimal ;\n  core:displayHidden "true"^^xsd:boolean .`,
    );
    expect(ttl).toContain(`  core:propertyGroup <${BASICS}> ;\n  core:propertyGroup <${PROVENANCE}> .`);
    expect(ttl).toContain(`<${A}.title>\n  a sh:PropertyShape ;\n  rdfs:label "title" ;\n  sh:datatype xsd:string ;\n  sh:group <${BASICS}> ;`);
    // sh:order of a property shape is a decimal too, as SHACL has it.
    expect(ttl).toContain(`  sh:order "1"^^xsd:decimal ;\n  sh:path <${X}title> .`);
    expect(ttl).not.toMatch(/\[\s*a sh:PropertyGroup/);
  });

  test('sh:ignoredProperties is an rdf:List with IRI cells under the shape', () => {
    const ttl = shapesToTurtle([Article]);
    expect(ttl).toContain(`  sh:ignoredProperties <${A}.ignoredProperties.0> ;`);
    expect(ttl).toContain(
      `<${A}.ignoredProperties.0>\n  a rdf:List ;\n  rdf:first <${X}extra> ;\n  rdf:rest <${A}.ignoredProperties.1> .`,
    );
    expect(ttl).toContain(`<${A}.ignoredProperties.1>\n  a rdf:List ;\n  rdf:first <${X}other> ;\n  rdf:rest rdf:nil .`);
    expect(ttl).not.toContain(`sh:ignoredProperties <${X}extra>`);
  });

  test('the metamodel reads the groups and the ignored properties back', () => {
    expect(() =>
      NodeShape.select((s) => [
        s.ignoredProperties,
        s.groups.select((g) => [g.label, g.order, g.description, g.displayHidden]),
        s.properties.select((p) => [p.group, p.order]),
      ]).toJSON(),
    ).not.toThrow();
  });
});

describe('groups and sub-shapes', () => {
  test('an override keeps its inherited group, and a sub-shape uses its ancestors groups', () => {
    @linkedShape
    class Feature extends Article {
      static targetClass = {id: `${X}Feature`};
      // an override that restates only its cardinality stays in its group
      @literalProperty({path: {id: `${X}source`}, maxCount: 1, minCount: 1})
      get source(): string {
        return null;
      }
      // a new property of the sub-shape joins a group the super-shape declares
      @literalProperty({path: {id: `${X}byline`}, maxCount: 1, group: groups.basics})
      get byline(): string {
        return null;
      }
    }
    expect(getPropertyShape(Feature.shape, 'source', false).group).toEqual({id: shapeGroupIri(Article.shape.id, 'provenance')});
    expect(getPropertyShape(Feature.shape, 'byline', false).group).toEqual({id: shapeGroupIri(Article.shape.id, 'basics')});
    // the sub-shape is written as declared: its new property names the super-shape's group, which
    // it does not own; the override's inherited group is left out (a reader inherits it again)
    const data = buildNodeShapeData(Feature.shape, Feature.shape.id) as {
      groups?: unknown[];
      properties: {label?: string; group?: unknown}[];
    };
    expect(data.groups).toBeUndefined();
    const groupOf = (label: string) => data.properties.find((p) => p.label === label)?.group;
    expect(groupOf('byline')).toEqual({id: shapeGroupIri(Article.shape.id, 'basics')});
    expect(groupOf('source')).toBeUndefined();
    const ttl = shapesToTurtle([Feature]);
    expect(ttl).toContain(`sh:group <${shapeGroupIri(Article.shape.id, 'basics')}>`);
    expect(ttl).not.toContain(`sh:group <${shapeGroupIri(Article.shape.id, 'provenance')}>`);
  });
});
