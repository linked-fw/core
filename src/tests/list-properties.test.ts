/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 *
 * List properties (`list: true`): the value is an rdf:List, read and written as its members in
 * order. Declaration, the select's cell walk and its result mapping (IRI and blank cells, a
 * cycle, a cell without rdf:first), the cells a create / update writes, validation, and the
 * in-memory store. The live round trip is in sparql-fuseki-shape-sync.test.ts.
 */
import {afterEach, beforeEach, describe, expect, jest, test} from '@jest/globals';
import {linkedPackage} from '../utils/Package';
import {Shape} from '../shapes/Shape';
import type {ShapeSet} from '../collections/ShapeSet';
import {linkedProperty, literalProperty, objectProperty, getNodeShapeUri, NodeShape, PropertyShape} from '../shapes/SHACL';
import {getPropertyShape} from '../shapes/SHACL';
import {List} from '../shapes/List';
import {lower} from '../queries/lower';
import {createToSparql, selectToSparql, updateToSparql, updateWhereToSparql} from '../sparql/irToAlgebra';
import {mapSparqlSelectResult, type SparqlBinding} from '../sparql/resultMapping';
import {listCellVars} from '../sparql/sparqlUtils';
import {listFieldValue} from '../queries/listValues';
import {InMemoryDataset} from '../memory/InMemoryDataset';
import type {
  IRCreateMutation,
  IRSelectQuery,
  IRUpdateMutation,
  IRUpdateWhereMutation,
} from '../queries/IntermediateRepresentation';
import {rdf} from '../ontologies/rdf';
import {shacl} from '../ontologies/shacl';
import type {NodeReferenceValue} from '../utils/NodeReference';
import type {IDataset} from '../interfaces/IDataset';
import {Expr} from '../expressions/Expr';
import {shapeSyncHash} from '../shapes/syncShapes';
import {graphRoutingFor, setShapeGraphs} from '../utils/graphRouting';
import {mutationEffects, queryDependencies} from '../queries/queryDependencies';

const {linkedShape} = linkedPackage('list-properties-test');
const X = 'https://example.org/list#';
const ex = (name: string) => ({id: `${X}${name}`});

@linkedShape
class Recipe extends Shape {
  static targetClass = ex('Recipe');

  @linkedProperty({path: ex('steps'), list: true})
  get steps(): (string | number | boolean | {id: string})[] {
    return null;
  }

  @literalProperty({path: ex('title'), maxCount: 1})
  get title(): string {
    return null;
  }

  @objectProperty({path: ex('variants'), shape: Recipe})
  get variants(): ShapeSet<Recipe> {
    return null;
  }
}

const R1 = `${X}r1`;
const RDF_NIL = rdf.nil.id;

describe('declaring a list property', () => {
  test('list: true is one owned rdf:List of List cells', () => {
    const ps = getPropertyShape(Recipe.shape, 'steps', false);
    expect(ps.list).toBe(true);
    expect(ps.maxCount).toBe(1);
    expect(ps.contains).toBe(true);
    expect(ps.valueShape).toEqual({id: List.shape.id});
    expect(getNodeShapeUri('@_linked/core', 'List')).toBe(List.shape.id);
  });

  test('a list property states no shape, class, datatype, contains or maxCount', () => {
    expect(() => {
      @linkedShape
      class BadList extends Shape {
        static targetClass = ex('BadList');
        @objectProperty({path: ex('items'), list: true, shape: Recipe, maxCount: 3})
        get items(): unknown[] {
          return null;
        }
      }
      return BadList;
    }).toThrow(/list property "items" cannot also declare `shape`, `maxCount`/);
  });

  test('a select types a list as its members', async () => {
    // Compile-time: the members, IRIs as {id} and literals as they are.
    const typed = async () => {
      const ps = await PropertyShape.select((p) => [p.in]).for(`${X}ps`);
      const members: (NodeReferenceValue | string | number | boolean)[] = ps!.in;
      const shape = await NodeShape.select((s) => [s.ignoredProperties]).for(`${X}s`);
      const ignored: NodeReferenceValue[] = shape!.ignoredProperties;
      return [members, ignored];
    };
    expect(typeof typed).toBe('function');
  });

  test('sh:in and sh:ignoredProperties are list properties', () => {
    expect(getPropertyShape(PropertyShape.shape, 'in', false).list).toBe(true);
    expect(getPropertyShape(NodeShape.shape, 'ignoredProperties', false).list).toBe(true);
  });
});

describe('select of a list property', () => {
  const selectIR = () => lower(Recipe.select((r) => [r.steps]).for(R1)) as IRSelectQuery;

  test('reads every cell of the list with its rdf:first and rdf:rest', () => {
    const sparql = selectToSparql(selectIR());
    const head = 'a0_steps';
    const vars = listCellVars(head);
    expect(sparql).toContain(`?${head} rdf:rest* ?${vars.cell}`);
    expect(sparql).toContain(`?${vars.cell} rdf:first ?${vars.first}`);
    expect(sparql).toContain(`?${vars.cell} rdf:rest ?${vars.rest}`);
    for (const v of [head, vars.cell, vars.first, vars.rest]) expect(sparql).toMatch(new RegExp(`SELECT[^{]*\\?${v}\\b`));
  });

  describe('result mapping', () => {
    let warn: ReturnType<typeof jest.spyOn>;
    beforeEach(() => {
      warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    });
    afterEach(() => warn.mockRestore());

    const iri = (value: string) => ({type: 'uri' as const, value});
    const blank = (value: string) => ({type: 'bnode' as const, value});
    const lit = (value: string, datatype?: string) => ({type: 'literal' as const, value, ...(datatype ? {datatype} : {})});
    const XSD = 'http://www.w3.org/2001/XMLSchema#';
    type Term = SparqlBinding[string];
    /** One binding per cell: the head, the cell, its first and rest. */
    const rows = (head: Term, cells: [Term, Term | undefined, Term | undefined][]): SparqlBinding[] => {
      const v = listCellVars('a0_steps');
      return cells.map(([cell, first, rest]) => ({
        a0: iri(R1),
        a0_steps: head,
        [v.cell]: cell,
        ...(first ? {[v.first]: first} : {}),
        ...(rest ? {[v.rest]: rest} : {}),
      }));
    };
    const map = (bindings: SparqlBinding[]) =>
      mapSparqlSelectResult({head: {vars: []}, results: {bindings}}, selectIR()) as unknown as {steps: unknown[]};

    test('puts IRI cells in list order, whatever order the rows come in, with typed literals', () => {
      const c = (i: number) => iri(`${R1}.steps.${i}`);
      const result = map(
        rows(c(0), [
          [c(2), iri(`${X}m`), iri(RDF_NIL)],
          [c(0), lit('a'), c(1)],
          [iri(RDF_NIL), undefined, undefined],
          [c(1), lit('2', `${XSD}integer`), c(2)],
        ]),
      );
      expect(result.steps).toEqual(['a', 2, {id: `${X}m`}]);
      expect(warn).not.toHaveBeenCalled();
    });

    test('walks blank-node cells by their labels', () => {
      const result = map(
        rows(blank('b0'), [
          [blank('b1'), lit('true', `${XSD}boolean`), iri(RDF_NIL)],
          [blank('b0'), lit('x'), blank('b1')],
        ]),
      );
      expect(result.steps).toEqual(['x', true]);
    });

    test('rdf:nil is the empty list, and a subject without a list has none', () => {
      expect(map(rows(iri(RDF_NIL), [[iri(RDF_NIL), undefined, undefined]])).steps).toEqual([]);
      expect(map([{a0: iri(R1)}]).steps).toEqual([]);
    });

    test('a cell without rdf:first is skipped, with a warning', () => {
      const result = map(
        rows(blank('b0'), [
          [blank('b0'), undefined, blank('b1')],
          [blank('b1'), lit('y'), iri(RDF_NIL)],
        ]),
      );
      expect(result.steps).toEqual(['y']);
      expect(warn).toHaveBeenCalledWith(expect.stringMatching(/has no rdf:first/));
    });

    test('a cyclic list is read up to the cycle, with a warning', () => {
      const result = map(
        rows(blank('b0'), [
          [blank('b0'), lit('p'), blank('b1')],
          [blank('b1'), lit('q'), blank('b0')],
        ]),
      );
      expect(result.steps).toEqual(['p', 'q']);
      expect(warn).toHaveBeenCalledWith(expect.stringMatching(/is cyclic/));
    });

    test('a nested list field is mapped per nested entity', () => {
      const ir = lower(Recipe.select((r) => [r.variants.select((v) => [v.steps])]).for(R1)) as IRSelectQuery;
      const sparql = selectToSparql(ir);
      const head = /\?(a1_steps)\b/.exec(sparql)?.[1];
      expect(head).toBe('a1_steps');
      const v = listCellVars('a1_steps');
      const variant = (id: string, cells: [string, string, string][]) =>
        cells.map(([cell, first, rest]) => ({
          a0: iri(R1),
          a1: iri(id),
          a1_steps: iri(`${id}.steps.0`),
          [v.cell]: iri(cell),
          [v.first]: lit(first),
          [v.rest]: iri(rest),
        }));
      const result = mapSparqlSelectResult(
        {
          head: {vars: []},
          results: {
            bindings: [
              ...variant(`${X}v1`, [[`${X}v1.steps.1`, 'second', RDF_NIL], [`${X}v1.steps.0`, 'first', `${X}v1.steps.1`]]),
              ...variant(`${X}v2`, [[`${X}v2.steps.0`, 'only', RDF_NIL]]),
            ],
          },
        },
        ir,
      ) as unknown as {variants: {id: string; steps: unknown[]}[]};
      expect(result.variants).toEqual([
        {id: `${X}v1`, steps: ['first', 'second']},
        {id: `${X}v2`, steps: ['only']},
      ]);
    });
  });
});

describe('writing a list property', () => {
  const cell = (i: number) => `<${R1}.steps.${i}>`;

  test('a create writes the cells under the subject, in order, ending in rdf:nil', () => {
    const ir = lower((Recipe.create({steps: ['a', 2, true, ex('m')]} as never) as any).withId(R1)) as unknown as IRCreateMutation;
    const sparql = createToSparql(ir);
    expect(sparql).toContain(`<${R1}> <${X}steps> ${cell(0)}`);
    expect(sparql).toContain(`${cell(0)} rdf:first "a" .`);
    expect(sparql).toContain(`${cell(0)} rdf:rest ${cell(1)} .`);
    expect(sparql).toContain(`${cell(1)} rdf:first "2"^^xsd:integer .`);
    expect(sparql).toContain(`${cell(2)} rdf:first "true"^^xsd:boolean .`);
    expect(sparql).toContain(`${cell(3)} rdf:first <${X}m> .`);
    expect(sparql).toContain(`${cell(3)} rdf:rest rdf:nil .`);
    // the create's result is the members it was given
    expect(ir.data.fields.find((f) => f.property.endsWith('.steps'))?.value).toEqual(['a', 2, true, ex('m')]);
  });

  test('an empty array writes rdf:nil', () => {
    const ir = lower((Recipe.create({steps: []} as never) as any).withId(R1)) as unknown as IRCreateMutation;
    expect(createToSparql(ir)).toContain(`<${R1}> <${X}steps> rdf:nil .`);
  });

  test('an update replaces the old cells: they go as the owned value, the new ones are inserted', () => {
    const ir = lower(Recipe.update({steps: ['z']} as never).for(R1)) as IRUpdateMutation;
    const sparql = updateToSparql(ir);
    const [del, insertAndWhere] = sparql.split(/\bINSERT\b/);
    const [insert, where] = insertAndWhere.split(/\bWHERE\b/);
    // the old list and its cells (the owned rdf:rest+ walk) are deleted
    expect(del).toContain(`<${R1}> <${X}steps> ?old_steps`);
    expect(where).toContain('?old_steps rdf:rest+ ?uc0_r');
    expect(insert).toContain(`${cell(0)} rdf:first "z" .`);
    expect(insert).toContain(`${cell(0)} rdf:rest rdf:nil .`);
  });

  test('a list is written as an array of literals and {id}s on a subject with an id', () => {
    expect(() => lower(Recipe.create({steps: 'a'} as never))).toThrow(/is a list: give it the array of its members/);
    expect(() => lower(Recipe.create({steps: [{title: 'x'}]} as never))).toThrow(
      /must be a literal or an \{id\} reference/,
    );
    const where = lower(Recipe.update({steps: ['a']} as never).forAll()) as IRUpdateWhereMutation;
    expect(() => updateWhereToSparql(where)).toThrow(/can only be written on a subject with an id/);
  });
});

describe('a list property in the in-memory store', () => {
  test('is written as cells, read back in order, and replaced', async () => {
    const store = new InMemoryDataset();
    await Recipe.create({steps: ['a', ex('m'), 3]} as never).withId(R1).exec(store);
    const read = async () => ((await Recipe.select((r) => [r.steps]).for(R1).exec(store)) as {steps: unknown[]}).steps;
    expect(await read()).toEqual(['a', ex('m'), 3]);
    await Recipe.update({steps: [false, 'b']} as never).for(R1).exec(store);
    expect(await read()).toEqual([false, 'b']);
    await Recipe.update({steps: []} as never).for(R1).exec(store);
    expect(await read()).toEqual([]);
  });
});

@linkedShape
class Book extends Shape {
  static targetClass = ex('Book');

  @literalProperty({path: ex('tags'), list: true})
  get tags(): string[] {
    return null;
  }

  @objectProperty({path: ex('authors'), list: true})
  get authors(): NodeReferenceValue[] {
    return null;
  }
}

const B1 = `${X}b1`;

describe('a list declared with @literalProperty or @objectProperty', () => {
  test('the decorator states the members kind; the list node has none', () => {
    const tags = getPropertyShape(Book.shape, 'tags', false);
    expect(tags.list).toBe(true);
    expect(tags.nodeKind).toBeUndefined();
    expect(tags.listMemberKind?.id).toBe(shacl.Literal.id);
    const authors = getPropertyShape(Book.shape, 'authors', false);
    expect(authors.nodeKind).toBeUndefined();
    expect(authors.listMemberKind?.id).toBe(shacl.IRI.id);
    expect(getPropertyShape(Recipe.shape, 'steps', false).listMemberKind).toBeUndefined();
  });

  test('a list states no datatype or nodeKind', () => {
    expect(() => {
      @linkedShape
      class BadLiteralList extends Shape {
        static targetClass = ex('BadLiteralList');
        @literalProperty({path: ex('codes'), list: true, datatype: ex('code'), nodeKind: shacl.Literal})
        get codes(): string[] {
          return null;
        }
      }
      return BadLiteralList;
    }).toThrow(/list property "codes" cannot also declare `datatype`, `nodeKind`/);
  });

  test('a create writes literal cells, an update replaces them', () => {
    const cell = (i: number) => `<${B1}.tags.${i}>`;
    const create = createToSparql(
      lower((Book.create({tags: ['sci-fi', 'classic', 'sci-fi']} as never) as any).withId(B1)) as unknown as IRCreateMutation,
    );
    expect(create).toContain(`<${B1}> <${X}tags> ${cell(0)}`);
    expect(create).toContain(`${cell(0)} rdf:first "sci-fi" .`);
    expect(create).toContain(`${cell(2)} rdf:first "sci-fi" .`);
    expect(create).toContain(`${cell(2)} rdf:rest rdf:nil .`);
    const update = updateToSparql(lower(Book.update({tags: ['classic']} as never).for(B1)) as IRUpdateMutation);
    expect(update).toContain(`<${B1}> <${X}tags> ?old_tags`);
    expect(update).toContain(`${cell(0)} rdf:first "classic" .`);
  });

  test('a member of the wrong kind is refused, by the write and by validation', () => {
    expect(() => lower((Book.create({tags: [ex('x')]} as never) as any).withId(B1))).toThrow(
      /list 'tags' must be a literal, got/,
    );
    expect(() => lower((Book.create({authors: ['x']} as never) as any).withId(B1))).toThrow(
      /list 'authors' must be an \{id\} reference, got/,
    );
    const tags = getPropertyShape(Book.shape, 'tags', false);
    expect(() => listFieldValue({property: tags.id, value: ['a', ex('x')]}, B1)).toThrow(
      /list property "tags" .* must be a literal, got/,
    );
  });

  test('round trip in the in-memory store', async () => {
    const store = new InMemoryDataset();
    await Book.create({tags: ['sci-fi', 'classic', 'sci-fi'], authors: [ex('a2'), ex('a1')]} as never).withId(B1).exec(store);
    const read = async () =>
      (await Book.select((b) => [b.tags, b.authors]).for(B1).exec(store)) as {tags: unknown[]; authors: unknown[]};
    expect(await read()).toMatchObject({tags: ['sci-fi', 'classic', 'sci-fi'], authors: [ex('a2'), ex('a1')]});
    await Book.update({tags: ['classic']} as never).for(B1).exec(store);
    expect((await read()).tags).toEqual(['classic']);
  });
});

// ---------------------------------------------------------------------------
// Review fixes: what a list accessor offers in a query, overrides, the sync hash, routed and
// filtered reads, grouping, and live-query dependencies.
// ---------------------------------------------------------------------------

describe('what a list accessor offers in a query', () => {
  test('a list of node references has no set operations, and a literal list refuses them at runtime', () => {
    // Compile-time: an array with {id} members is a list, read as a whole.
    const typed = () => {
      // @ts-expect-error a list is read as a whole: no min() over its members
      PropertyShape.select((p) => [p.in.min()]);
      // @ts-expect-error a list is read as a whole: no size()
      PropertyShape.select((p) => [p.in.size()]);
      // @ts-expect-error a list is read as a whole: no equals()
      PropertyShape.select((p) => p.in.equals('a'));
    };
    expect(typeof typed).toBe('function');
    // A literal list's type cannot be told from a multi-valued literal's: the runtime says why.
    expect(() => lower(Book.select((b) => [b.tags.min()]).for(B1))).toThrow(
      /The list property "tags" is read as a whole \(its members, in order\): a query cannot use \.min\(\) on it/,
    );
    expect(() => lower(Book.select((b) => [b.tags.size()]).for(B1))).toThrow(/cannot use \.size\(\) on it/);
    expect(() => lower(Book.select((b) => [b.tags]).where((b) => b.tags.equals('x')).for(B1))).toThrow(
      /cannot use \.equals\(\) on it/,
    );
  });

  test('a boolean list selects as an array of booleans', async () => {
    @linkedShape
    class Checklist extends Shape {
      static targetClass = ex('Checklist');
      @literalProperty({path: ex('done'), list: true})
      get done(): boolean[] {
        return null;
      }
    }
    const store = new InMemoryDataset();
    await Checklist.create({done: [true, false, true]}).withId(`${X}c1`).exec(store);
    const row = await Checklist.select((c) => [c.done]).for(`${X}c1`).exec(store);
    // Compile-time: an array, as the result mapping returns.
    const done: boolean[] = row!.done;
    expect(done).toEqual([true, false, true]);
  });
});

describe('overriding a list property', () => {
  @linkedShape
  class TaggedBase extends Shape {
    static targetClass = ex('TaggedBase');
    @literalProperty({path: ex('labels'), list: true})
    get labels(): string[] {
      return null;
    }
    @literalProperty({path: ex('notes')})
    get notes(): string[] {
      return null;
    }
  }

  test('an override without list: true is still the list', () => {
    @linkedShape
    class TaggedSub extends TaggedBase {
      static targetClass = ex('TaggedSub');
      @literalProperty({path: ex('labels'), minCount: 1})
      get labels(): string[] {
        return null;
      }
    }
    const ps = getPropertyShape(TaggedSub.shape, 'labels', false);
    expect(ps.list).toBe(true);
    expect(ps.listMemberKind?.id).toBe(shacl.Literal.id);
    expect(ps.nodeKind).toBeUndefined();
    expect(ps.minCount).toBe(1);
    const sparql = selectToSparql(lower(TaggedSub.select((t) => [t.labels]).for(`${X}t1`)) as IRSelectQuery);
    expect(sparql).toContain(`?a0_labels rdf:rest* ?${listCellVars('a0_labels').cell}`);
    const create = createToSparql(
      lower((TaggedSub.create({labels: ['a']} as never) as any).withId(`${X}t1`)) as unknown as IRCreateMutation,
    );
    expect(create).toContain(`<${X}t1.labels.0> rdf:first "a" .`);
  });

  test('an override that states what a list cannot have, changes its members kind, or makes a list is refused', () => {
    expect(() => {
      @linkedShape
      class TypedLabels extends TaggedBase {
        static targetClass = ex('TypedLabels');
        @literalProperty({path: ex('labels'), datatype: ex('code')})
        get labels(): string[] {
          return null;
        }
      }
      return TypedLabels;
    }).toThrow(/Invalid override for TypedLabels\.labels: the inherited property is a list .* `datatype`/);
    expect(() => {
      @linkedShape
      class LinkLabels extends TaggedBase {
        static targetClass = ex('LinkLabels');
        @objectProperty({path: ex('labels')})
        get labels(): string[] {
          return null;
        }
      }
      return LinkLabels;
    }).toThrow(/Invalid override for LinkLabels\.labels: the list's members cannot change kind/);
    expect(() => {
      @linkedShape
      class ListNotes extends TaggedBase {
        static targetClass = ex('ListNotes');
        @literalProperty({path: ex('notes'), list: true})
        get notes(): string[] {
          return null;
        }
      }
      return ListNotes;
    }).toThrow(/Invalid override for ListNotes\.notes: a property that is not a list cannot become one/);
  });
});

describe('the shape sync hash of a list', () => {
  test('keeps the order of list values, and ignores the order of set values', () => {
    const iri = `${X}HashShape`;
    const prop = (values: unknown[]) => ({id: `${iri}/p`, path: ex('p'), in: values});
    const hash = (data: Record<string, unknown>) => shapeSyncHash(data, iri);
    expect(hash({properties: [prop(['a', 'b'])]})).not.toBe(hash({properties: [prop(['b', 'a'])]}));
    expect(hash({ignoredProperties: [ex('a'), ex('b')]})).not.toBe(hash({ignoredProperties: [ex('b'), ex('a')]}));
    const other = {id: `${iri}/q`, path: ex('q')};
    expect(hash({properties: [prop(['a']), other]})).toBe(hash({properties: [other, prop(['a'])]}));
  });
});

describe('reading a list in a routed or filtered select', () => {
  test('a routed read reads the cells in the owner graphs', () => {
    const G = 'https://example.org/data/graph/recipes';
    const ds = {} as unknown as IDataset;
    setShapeGraphs(ds, {[Recipe.shape.id]: G});
    const sparql = selectToSparql(lower(Recipe.select((r) => [r.steps])) as IRSelectQuery, {routing: graphRoutingFor(ds)});
    const vars = listCellVars('a0_steps');
    expect(sparql).not.toContain('FROM NAMED');
    expect(sparql).toMatch(new RegExp(`GRAPH <${G}> \\{[^}]*\\?${vars.cell} rdf:first \\?${vars.first}`));
    // one GRAPH around the whole pattern: the cells are read where the recipe is
    expect(sparql.match(/GRAPH </g)).toHaveLength(1);
    expect(sparql).toContain(`?${vars.cell} rdf:rest ?${vars.rest}`);
  });

  test('a list whose head a top-level filter requires still reads its cells', () => {
    const sparql = selectToSparql(
      lower(Recipe.select((r) => [r.steps]).where((r) => (r.steps as unknown as {isIri(): never}).isIri())) as IRSelectQuery,
    );
    const vars = listCellVars('a0_steps');
    expect(sparql).toContain(`?a0_steps rdf:rest* ?${vars.cell}`);
    expect(sparql).toContain(`?${vars.cell} rdf:first ?${vars.first}`);
  });

  test('a list whose head an inline filter reads still reads its cells', () => {
    const sparql = selectToSparql(
      lower(
        Recipe.select((r) => [
          r.variants.where((v) => (v.steps as unknown as {isDefined(): never}).isDefined()).select((v) => [v.steps]),
        ]),
      ) as IRSelectQuery,
    );
    const vars = listCellVars('a1_steps');
    expect(sparql).toContain(`?a1_steps rdf:rest* ?${vars.cell}`);
    expect(sparql).toContain(`?${vars.cell} rdf:first ?${vars.first}`);
  });
});

describe('grouping by a list', () => {
  test('a list field is refused as a group key', () => {
    expect(() =>
      selectToSparql(
        lower(
          (Recipe.select((r) => ({steps: r.steps, n: Expr.count()})) as unknown as {groupBy(k: string): never}).groupBy(
            'steps',
          ),
        ) as IRSelectQuery,
      ),
    ).toThrow(/groupBy: the field "steps" is a list property and cannot be a group key/);
  });
});

describe('live-query dependencies of a list', () => {
  test('a select of a list depends on the cells it reads', () => {
    const deps = queryDependencies(Recipe.select((r) => [r.steps]).for(R1));
    expect(deps.hidden).toContain(rdf.first.id);
    expect(deps.hidden).toContain(rdf.rest.id);
    // an update of a cell writes what the select read
    const effects = mutationEffects(List.update({first: 'changed'} as never).for(`${R1}.steps.0`));
    expect(effects.props).toContain(rdf.first.id);
  });

  test('a list replacement reports the cells it writes', () => {
    const effects = mutationEffects(Recipe.update({steps: ['z']} as never).for(R1));
    expect(effects.props).toContain(`${X}steps`);
    expect(effects.props).toContain(rdf.first.id);
    expect(effects.props).toContain(rdf.rest.id);
    expect(effects.ids).toContain(`${R1}.steps.0`);
    // emptying a list removes cells too
    const emptied = mutationEffects(Recipe.update({steps: []} as never).for(R1));
    expect(emptied.props).toContain(rdf.first.id);
    expect(emptied.props).toContain(rdf.rest.id);
  });
});
