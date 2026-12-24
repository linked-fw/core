import {describe, expect, test} from '@jest/globals';
import {linkedPackage} from '../utils/Package';
import {Shape} from '../shapes/Shape';
import {literalProperty, objectProperty} from '../shapes/SHACL';
import {syncShape, syncShapes} from '../shapes/syncShapes';
import {validate, validateByClass, ShapeValidationError} from '../shapes/validation';
import {shacl} from '../ontologies/shacl';
import '../shapes/index';

/**
 * Shape sync refuses a shape it cannot write before it deletes the stored one, and reads an
 * unanswered read as no shapes; validation reaches every level of a nested description
 * (report 126, findings 53, 55 and 61).
 */
const {linkedShape} = linkedPackage('sync-and-deep-validation');
const X = 'https://example.org/sdv#';
const iri = (name: string) => ({id: `${X}${name}`});

@linkedShape
class Node extends Shape {
  static targetClass = iri('Node');

  @literalProperty({path: iri('name'), minCount: 1, maxCount: 1})
  get name(): string { return ''; }

  @objectProperty({path: iri('next'), shape: Node, maxCount: 1})
  get next(): Node { return null as any; }

  @objectProperty({path: iri('other'), shape: Node, maxCount: 1})
  get other(): Node { return null as any; }
}

/** `sh:order` is an integer in the shape of shapes, so this shape cannot be stored. */
@linkedShape
class Unstorable extends Shape {
  static targetClass = iri('Unstorable');

  @literalProperty({path: iri('a'), order: 1.5})
  get a(): string { return ''; }
}

@linkedShape
class Spaced extends Shape {
  static targetClass = iri('Spaced');

  @objectProperty({path: iri('a'), shape: Node})
  get a(): Node { return null as any; }
}

function store(rows: unknown) {
  const calls: string[] = [];
  const dataset = {
    readQuery: async () => rows,
    createQuery: async () => { calls.push('create'); return {}; },
    deleteQuery: async () => { calls.push('delete'); return {deleted: [], count: 0}; },
    updateQuery: async () => ({}),
  } as any;
  return {calls, dataset};
}

describe('shape sync', () => {
  test('a shape whose create is refused is not deleted first', async () => {
    const {calls, dataset} = store([]);
    await expect(syncShape(Unstorable, dataset)()).rejects.toThrow(ShapeValidationError);
    expect(calls).toEqual([]);
  });

  test.each([
    ['its target class', {targetClass: iri('Two words')}, {}],
    ['a class', {}, {class: iri('Two words')}],
    ['a value', {}, {hasValueConstraint: iri('Two words')}],
    ['a list of values', {}, {in: [iri('ok'), iri('Two words')]}],
    ['an equal property', {}, {equalsConstraint: iri('Two words')}],
  ])('an IRI no store can write, in %s, is refused before the delete', async (_where, shape, property) => {
    const {targetClass, propertyShapes: [a]} = Spaced.shape;
    const plain = {...a};
    Object.assign(Spaced.shape, shape);
    Object.assign(a, property);
    const {calls, dataset} = store([]);
    await expect(syncShape(Spaced, dataset)()).rejects.toThrow(/Spaced cannot be stored: Invalid IRI/);
    expect(calls).toEqual([]);
    Object.assign(Spaced.shape, {targetClass});
    for (const key of Object.keys(a)) if (!(key in plain)) delete (a as any)[key];
  });

  test.each(['all', 'ownedNamespaces'] as const)('a store that answers null has no orphans (%s)', async (orphanScope) => {
    const {dataset} = store(null);
    expect((await syncShapes(dataset, {orphanScope})).length).toBeGreaterThan(0);
  });
});

describe('validation of a deep description', () => {
  const chain = (levels: number): any => {
    let node: any = {name: {id: `${X}wrong`}};
    for (let i = 0; i < levels; i++) node = {name: `n${i}`, next: node};
    return node;
  };
  const deepest = (levels: number) => [...Array(levels).fill('next'), 'name'].join('.');

  test.each([10, 11, 40])('a mistake %i levels down is found', (levels) => {
    const {conforms, results} = validate(Node, chain(levels));
    expect(conforms).toBe(false);
    expect(results.map((r) => r.propertyPath)).toEqual([deepest(levels)]);
    expect(validateByClass(chain(levels), {types: [iri('Node').id]}).results).toEqual(results);
    expect(() => (Node as any).create(chain(levels)).toJSON()).toThrow(ShapeValidationError);
  });

  test('a maxDepth that leaves something out says so', () => {
    const {conforms, results} = validate(Node, chain(3), {maxDepth: 2});
    expect(conforms).toBe(true);
    expect(results).toMatchObject([{resultSeverity: shacl.Info, propertyPath: 'next.next.next'}]);
    expect(validate(Node, chain(3), {maxDepth: 3}).conforms).toBe(false);
    expect(validate(Node, {name: 'a', next: {id: `${X}b`}}, {maxDepth: 0}).results).toEqual([]);
  });

  test('thousands of levels, and one description reached a million ways, are validated once each', () => {
    const {results} = validate(Node, chain(5000));
    expect(results).toHaveLength(1);
    let shared: any = {name: {id: `${X}wrong`}};
    for (let i = 0; i < 20; i++) shared = {name: 'n', next: shared, other: shared};
    expect(validate(Node, shared).results.map((r) => r.propertyPath)).toEqual([deepest(20)]);
  });

  test('results keep the order of the data', () => {
    const wrong = {id: `${X}wrong`};
    const {results} = validate(Node, {next: {next: {name: wrong}, name: wrong}, name: wrong});
    expect(results.map((r) => r.propertyPath)).toEqual(['next.next.name', 'next.name', 'name']);
  });

  test('a description that contains itself is entered once', () => {
    const a: any = {name: 'a'};
    a.next = {name: {id: `${X}wrong`}, next: a};
    expect(validate(Node, a).results.map((r) => r.propertyPath)).toEqual(['next.name']);
    expect(validateByClass({type: iri('Node'), ...a}).results.map((r) => r.propertyPath)).toContain('next.name');
  });
});

test('a shape that stops the plan is named', async () => {
  @linkedShape
  class Unknown extends Shape {
    static targetClass = iri('Unknown');

    @literalProperty({path: {inv: 'nope126:a'}})
    get a(): string { return ''; }
  }
  await expect(syncShapes(store([]).dataset)).rejects.toThrow(`The shape ${Unknown.shape.id} cannot be stored: Unknown prefix "nope126"`);
});
